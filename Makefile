.PHONY: deploy

AWS_PROFILE ?= curve
AWS_REGION  ?= us-east-2
CDK_ENV     = AWS_PROFILE=$(AWS_PROFILE) AWS_REGION=$(AWS_REGION) CDK_DEFAULT_REGION=$(AWS_REGION)

FRONTEND_DIR = frontend-app
BACKEND_DIR  = backend-api

deploy:
	@echo "🔨 Compilando backend (NestJS)..."
	cd $(BACKEND_DIR) && npm install --silent && npm run build
	@echo "🌐 Compilando frontend (Expo Web)..."
	cd $(FRONTEND_DIR) && npm install --silent && npx expo export --platform web
	@node -e "\
	  var fs=require('fs');\
	  var p='$(FRONTEND_DIR)/dist/index.html';\
	  var html=fs.readFileSync(p,'utf8');\
	  var sw='<script>if(\"serviceWorker\"in navigator){navigator.serviceWorker.getRegistrations().then(function(r){r.forEach(function(s){s.unregister()})});if(\"caches\"in window){caches.keys().then(function(k){k.forEach(function(n){caches.delete(n)})})}}</script>';\
	  if(!html.includes('serviceWorker')){fs.writeFileSync(p,html.replace('<body>','<body>'+sw));console.log('SW deregistration injected into index.html');}\
	  else{console.log('SW deregistration already present');}"
	cp $(FRONTEND_DIR)/flutter_service_worker.js $(FRONTEND_DIR)/dist/flutter_service_worker.js
	@echo "✅ Frontend listo → $(FRONTEND_DIR)/dist/"
	@echo "🔨 Compilando CDK (TypeScript)..."
	npm install --silent && npx tsc -p tsconfig.json
	@echo "🚀 Deployando infraestructura..."
	$(CDK_ENV) npx cdk deploy --all --require-approval never
	@echo "✅ Deploy completo"
