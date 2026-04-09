# Pocket Budget

Project-specific documentation:

- [App documentation](docs/APP_DOCUMENTATION.md)

# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.

## Google Drive backup setup

The backups screen now supports Google sign-in and user-initiated Drive backup/restore without a server.

Add your OAuth client IDs to your Expo app config `extra` values:

```json
{
  "expo": {
    "extra": {
      "iosClientId": "YOUR_IOS_CLIENT_ID",
      "androidClientId": "YOUR_ANDROID_CLIENT_ID",
      "webClientId": "YOUR_WEB_CLIENT_ID",
      "clientId": "YOUR_EXPO_OR_WEB_CLIENT_ID"
    }
  }
}
```

The app stores the backup in the signed-in user’s Google Drive app data folder and only touches it when the user taps the backup or sync buttons.
