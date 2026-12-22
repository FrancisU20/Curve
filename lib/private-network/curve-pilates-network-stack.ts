import { Fn, Stack, StackProps } from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import { Construct } from 'constructs';

import { FunctionPlacement } from './function-placement';

const ipv6RangeParameter = '/curve/network/ipv6-cidr';
const ipv6SubnetCount = 256;
const ipv6SubnetBits = '64';
const httpsPort = 443;
const privateSubnets = [
  { id: 'PrivateSubnetA', zone: 'a', range: '172.31.48.0/24' },
  { id: 'PrivateSubnetB', zone: 'b', range: '172.31.49.0/24' },
];

export class CurvePilatesNetworkStack extends Stack {
  readonly placement: FunctionPlacement;

  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const vpcId = this.node.getContext('curve:vpcId') as string;
    const databaseClientGroupId = this.node.getContext(
      'curve:databaseClientSecurityGroupId',
    ) as string;
    const routeTable = new ec2.CfnRouteTable(this, 'PrivateRouteTable', { vpcId });
    const gateway = new ec2.CfnEgressOnlyInternetGateway(this, 'EgressOnlyGateway', { vpcId });
    const route = new ec2.CfnRoute(this, 'Ipv6Route', {
      routeTableId: routeTable.attrRouteTableId,
      destinationIpv6CidrBlock: '::/0',
      egressOnlyInternetGatewayId: gateway.attrId,
    });
    new ec2.CfnVPCEndpoint(this, 'StorageEndpoint', {
      vpcId,
      serviceName: `com.amazonaws.${this.region}.s3`,
      routeTableIds: [routeTable.attrRouteTableId],
    });

    const ipv6Ranges = Fn.cidr(
      ssm.StringParameter.valueForStringParameter(this, ipv6RangeParameter),
      ipv6SubnetCount,
      ipv6SubnetBits,
    );
    const subnets = privateSubnets.map(({ id: subnetId, zone, range }, index) => {
      const subnet = new ec2.CfnSubnet(this, subnetId, {
        vpcId,
        availabilityZone: `${this.region}${zone}`,
        cidrBlock: range,
        ipv6CidrBlock: Fn.select(index, ipv6Ranges),
      });
      const association = new ec2.CfnSubnetRouteTableAssociation(this, `${subnetId}Routes`, {
        subnetId: subnet.attrSubnetId,
        routeTableId: routeTable.attrRouteTableId,
      });
      association.addDependency(route);
      return subnet;
    });

    const vpc = ec2.Vpc.fromVpcAttributes(this, 'Vpc', {
      vpcId,
      availabilityZones: subnets.map((subnet) => subnet.availabilityZone as string),
      privateSubnetIds: subnets.map((subnet) => subnet.attrSubnetId),
    });
    const outbound = new ec2.SecurityGroup(this, 'OutboundGroup', {
      vpc,
      description: 'Outbound HTTPS for the Curve functions',
      allowAllOutbound: false,
    });
    outbound.addEgressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(httpsPort));
    outbound.addEgressRule(ec2.Peer.anyIpv6(), ec2.Port.tcp(httpsPort));

    this.placement = {
      vpc,
      vpcSubnets: { subnets: vpc.privateSubnets },
      securityGroups: [
        outbound,
        ec2.SecurityGroup.fromSecurityGroupId(this, 'DatabaseClientGroup', databaseClientGroupId, {
          mutable: false,
        }),
      ],
      ipv6AllowedForDualStack: true,
    };
  }
}
