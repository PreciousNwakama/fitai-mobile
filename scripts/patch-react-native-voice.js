const fs = require('fs');
const path = require('path');

const buildGradlePath = path.join(
  __dirname,
  '..',
  'node_modules',
  '@react-native-voice',
  'voice',
  'android',
  'build.gradle'
);

if (!fs.existsSync(buildGradlePath)) {
  process.exit(0);
}

const patched = `apply plugin: 'com.android.library'

def getExtOrDefault = { name, fallback ->
    return rootProject.ext.has(name) ? rootProject.ext.get(name) : fallback
}

repositories {
    mavenLocal()
    google()
    mavenCentral()
    maven {
        url "$projectDir/../node_modules/react-native/android"
    }
    maven {
        url "$projectDir/../../react-native/android"
    }
}

android {
    namespace "com.wenkesj.voice"
    compileSdk getExtOrDefault("compileSdkVersion", 36)

    defaultConfig {
        minSdkVersion getExtOrDefault("minSdkVersion", 24)
        targetSdkVersion getExtOrDefault("targetSdkVersion", 36)
        versionCode 1
        versionName "1.0"
    }
}

dependencies {
    implementation 'com.facebook.react:react-android'
}
`;

const current = fs.readFileSync(buildGradlePath, 'utf8');
if (current !== patched) {
  fs.writeFileSync(buildGradlePath, patched);
  console.log('Patched @react-native-voice/voice Android Gradle config.');
}
