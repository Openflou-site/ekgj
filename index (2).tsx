name: Build APK Release (Openflou Stable Build)
on:
  workflow_dispatch: # Позволяет запускать сборку вручную кнопкой

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: 📥 Checkout Code
        uses: actions/checkout@v4

      - name: 🏗 Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 20

      - name: 🏗 Install pnpm
        run: npm install -g pnpm

      - name: 🏗 Setup Java (JDK 17)
        uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'

      - name: 📦 Install Dependencies
        run: |
          pnpm config set shamefully-hoist true
          pnpm install --no-frozen-lockfile

      - name: 🏗 Prebuild Android Directory
        run: npx expo prebuild --platform android --no-install

      - name: 🔧 Global Patch (Bypass JitPack & Fix Stripe)
        run: |
          # Ускоряем падение при сетевых ошибках, чтобы не ждать по 10 минут
          echo "systemProp.org.gradle.internal.http.socketTimeout=60000" >> android/gradle.properties
          echo "systemProp.org.gradle.internal.http.connectionTimeout=60000" >> android/gradle.properties
          
          # Убираем динамические версии (+), которые лезут на упавший JitPack
          find . -name "build.gradle" -type f -exec sed -i 's/com.stripe:stripe-android:+/com.stripe:stripe-android:21.12.0/g' {} +
          find . -name "build.gradle" -type f -exec sed -i 's/com.stripe:financial-connections:+/com.stripe:financial-connections:21.12.0/g' {} +

          # Перезаписываем основной build.gradle, полностью исключая JitPack
          cat <<EOF > android/build.gradle
          buildscript {
              ext {
                  buildToolsVersion = "35.0.0"
                  minSdkVersion = 24
                  compileSdkVersion = 35
                  targetSdkVersion = 35
                  ndkVersion = "27.0.12077973"
                  kotlinVersion = "2.0.0"
              }
              repositories {
                  google()
                  mavenCentral()
              }
              dependencies {
                  classpath('com.android.tools.build:gradle:8.8.2')
                  classpath('com.facebook.react:react-native-gradle-plugin')
                  classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:2.0.0")
                  classpath("org.jetbrains.kotlin:compose-compiler-gradle-plugin:2.0.0")
              }
          }

          allprojects {
              repositories {
                  google()
                  mavenCentral()
                  // JitPack удален, так как сервер часто выдает Error 521
              }
              
              configurations.all {
                  resolutionStrategy {
                      force 'com.stripe:stripe-android:21.12.0'
                      force 'com.stripe:financial-connections:21.12.0'
                      cacheDynamicVersionsFor 0, 'seconds'
                      cacheChangingModulesFor 0, 'seconds'
                  }
              }
          }
          EOF

          # Включаем MultiDex и фильтруем архитектуры для уменьшения веса APK
          FILE_APP="android/app/build.gradle"
          sed -i '/defaultConfig {/a \        multiDexEnabled true' $FILE_APP
          sed -i '/release {/a \            ndk { abiFilters "arm64-v8a" }' $FILE_APP

      - name: 🚀 Build Release APK
        env:
          NODE_ENV: production
          _JAVA_OPTIONS: "-Xmx4g"
        run: |
          cd android
          chmod +x gradlew
          ./gradlew assembleRelease

      - name: 📂 Upload Artifact
        uses: actions/upload-artifact@v4
        with:
          name: Openflou-Final-APK
          path: android/app/build/outputs/apk/release/app-release.apk
          
