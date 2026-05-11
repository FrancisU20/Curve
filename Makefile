.PHONY: deploy deploy-ios deploy-android

AWS_PROFILE ?= curve
AWS_REGION  ?= us-east-2
CDK_ENV     = AWS_PROFILE=$(AWS_PROFILE) AWS_REGION=$(AWS_REGION) CDK_DEFAULT_REGION=$(AWS_REGION)

FRONTEND_DIR = frontend-app
BACKEND_DIR  = backend-api
IOS_SCHEME            = CurvePilatesStudio
APPLE_TEAM_ID        ?= 45DSVBXLVW
ANDROID_STORE_PASSWORD ?= Studiopilates2024
ANDROID_KEY_ALIAS      ?= curvepilateskey
ANDROID_KEY_PASSWORD   ?= Studiopilates2024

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

deploy-ios:
	@echo "📦 Instalando dependencias..."
	cd $(FRONTEND_DIR) && npm install --silent
	@echo "🔨 Generando proyecto nativo iOS (prebuild)..."
	cd $(FRONTEND_DIR) && npx expo prebuild --platform ios --clean --no-install
	@echo "🔗 Instalando CocoaPods..."
	cd $(FRONTEND_DIR)/ios && pod install
	@echo "📦 Archivando con Xcode..."
	set -o pipefail && cd $(FRONTEND_DIR)/ios && xcodebuild \
		-workspace "$(IOS_SCHEME).xcworkspace" \
		-scheme "$(IOS_SCHEME)" \
		-configuration Release \
		-destination generic/platform=iOS \
		-archivePath "../build/$(IOS_SCHEME).xcarchive" \
		DEVELOPMENT_TEAM=$(APPLE_TEAM_ID) \
		CODE_SIGN_STYLE=Automatic \
		archive | (command -v xcpretty >/dev/null 2>&1 && xcpretty || cat)
	@echo ""
	@echo "✅ Archive listo en: $(FRONTEND_DIR)/build/$(IOS_SCHEME).xcarchive"
	@echo "👉 Abre Xcode → Window → Organizer → selecciona el archive → Distribute App → TestFlight"
	open "$(FRONTEND_DIR)/build"

deploy-android:
	@echo "📦 Instalando dependencias..."
	cd $(FRONTEND_DIR) && npm install --silent
	@echo "🔨 Generando proyecto nativo Android (prebuild)..."
	cd $(FRONTEND_DIR) && npx expo prebuild --platform android --clean --no-install
	@echo "🔨 Compilando y firmando App Bundle (.aab)..."
	cd $(FRONTEND_DIR)/android && ./gradlew bundleRelease \
		-Pandroid.injected.signing.store.file=$(CURDIR)/$(FRONTEND_DIR)/keys/curvepilateskey.jks \
		-Pandroid.injected.signing.store.password=$(ANDROID_STORE_PASSWORD) \
		-Pandroid.injected.signing.key.alias=$(ANDROID_KEY_ALIAS) \
		-Pandroid.injected.signing.key.password=$(ANDROID_KEY_PASSWORD)
	@echo "✅ App Bundle firmado generado en:"
	@echo "   $(FRONTEND_DIR)/android/app/build/outputs/bundle/release/app-release.aab"
