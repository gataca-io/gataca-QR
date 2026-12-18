# Gataca-SSIButton

This component built using Stencil displays a "Quick SSI Access" button, in the same role as a sign-in button for an OAuth provider.

Load the package as described in the [package README](../../../readme.md). The script tags and Connect v1 endpoints in the samples below are from older releases.

This component wraps the logic to display and hide a Gataca-QR component under a button. To configure and integrate it, you need to follow the same process as the basic [Gataca-QR component](../gataca-qr/readme.md).

With `enable-dc-api`, a browser that allows a supported Digital Credentials protocol shows this button instead of the QR modal, including desktop cross-device. Protocol selection from the Connect `request_uri` is documented in the [package README](../../../readme.md). `fillSession` is required for that path. A successful DC API presentation does not call `successCallback`.

This component can be used with the prerequisite of having an application which can be integrated with GATACA Components: Connect and Certify. More precisely, your application will need to be able to perform the two operations against your connect or certify servers:

1. Create sessions
2. Consult sessions

## Integrations

### Pure JS

You can include the components by importing the library, available on NPM:

#### Script tag

Put a script tag similar to the source [https://unpkg.com/gatacaqr/dist/gatacaqr.js](https://unpkg.com/gatacaqr/dist/gatacaqr.js) in the head of your index.html. Check for the last version:

```html
<!DOCTYPE html>
<html dir="ltr" lang="en">
  <head>
    <meta charset="utf-8" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=5.0"
    />
    <script src="https://unpkg.com/gatacaqr@2.0.0/dist/gatacaqr.js"></script>
  </head>
  ...
</html>
```

#### Example

```html
<!DOCTYPE html>
<html dir="ltr" lang="en">
  <head>
    <meta charset="utf-8" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=5.0"
    />
    <title>Gataca SSI Button</title>
    <script type="module" src="/build/gatacaqr.esm.js"></script>
    <script nomodule src="/build/gatacaqr.js"></script>
  </head>
  <body>
    <div>
      <gataca-ssibutton
        id="gataca-qr"
        qrRole="connect"
        callback-server="https://connect.gataca.io"
      >
        <!-- TODO Change with your connect server-->
      </gataca-ssibutton>
    </div>

    <script>
      const qr = document.getElementById("gataca-qr");
      var count = 0;
      var ok = true;

      qr.successCallback = (data) => {
        //TODO Change with what you want to happen when the session is validated
        alert("ALL OK" + data);
      };
      qr.errorCallback = () => {
        //TODO Change with what you want to happen when the session is expired or the user provides invalid credentials
        alert("some error");
      };

      qr.createSession = () => {
        // Authentication request is required
        return {
          sessionId: "TWp3V2R1N29ZcmFMY3Nvd3ZPb3k0UlMz",
          authenticationRequest: "",
        };
      };

      qr.checkStatus = () => {
        //TODO Change with and invocation to your Backend service to query the status of the session
        count++;
        if (count == 10) {
          return { result: ok ? 1 : 2, data: { name: "test", token: "x" } };
        }
        return { result: 0 };
      };
    </script>
  </body>
</html>
```

You can use this component with an already created session, which can be inserted on the sessionId property on the element, or passed via query parameter _id_ or _sessionId_ on the current URL.
You can also provide a method to generate a new session like in the example, or, in the rare event of matching the authorizer API, just the endpoint to your application.

In order to consult sessions, both options are also available, depending on how you want to develop your own API.

### React App Integration

Import the library

```bash
npm install @gataca/qr --save
```

or

```bash
yarn add @gataca/qr
```

In your base file index.js (or index.tsx), include:

```typescript
import { applyPolyfills, defineCustomElements } from "@gataca/qr/loader";

//before ReactDOM.render
applyPolyfills().then(() => {
  defineCustomElements(window);
});
```

The integration would depend if your using a Class Component or a Function Component. Supposing a function component (adaptation to class components is trivial), you would need to include:

```typescript
type MyProps = {
    ...
    verifier?: boolean
    configId?: string
    appToken?: string
}


export const dummyComponent: React.FC<MyProps> = (props) => {
  ...
  const { verifier, appToken, configId } = props
  const qr = useRef(null)
  let gqr: HTMLGatacaQrElement | undefined

  useEffect(() => {
            if (qr != null && qr.current != null) {
                gqr = qr.current! as HTMLGatacaQrElement
                gqr.createSession = createSession
                gqr.checkStatus = checkStatus
                gqr.successCallback = createSessionSuccess
                gqr.errorCallback = createSessionError
        }
    })


    //TODO Implement your own service logic invocation. This is just a dummy mimicking the Connect/Certify v1 APIs asuming you get an app token in props
     const createSession = async (): Promise<{
        sessionId: string
        authenticationRequest?: string
    }> => {
        try {
            let endpoint =
                server +
                (verifier ? '/api/v1/sessions' : '/api/v1/issuanceRequests')
            let response = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: 'jwt ' + appToken,
                },
                body: verifier
                    ? '{"ssiConfigId": "' + configId + '"}'
                    : '{"group": "' + configId + '"}',
            })
            let data = await response.json()
            return { sessionId: data.id! }
        } catch (error) {
            setSessionErrorState(true)
            throw error
        }
    }

    const checkStatus = async (): Promise<{
        result: RESULT_STATUS
        data?: any
    }> => {
        //TODO Implement your own service logic invocation. This is just a dummy mimicking the Connect/Certify v1 APIs asuming you get an app token in props
        if (!appToken || error) {
            gqr?.stop()
        }
        const endpoint =
            server +
            (verifier ? '/api/v1/sessions/' : '/admin/v1/issuanceRequests/') +
            sessionId
        let response = await fetch(endpoint, {
            method: 'GET',
            headers: {
                Authorization: 'jwt ' + appToken,
                'Content-Type': 'application/json',
            },
        })

        if (verifier) {
            let req = await response
            return req.status === 200
                ? { result: RESULT_STATUS.SUCCESS }
                : req.status === 204
                ? { result: RESULT_STATUS.ONGOING }
                : { result: RESULT_STATUS.FAILED }
        } else {
            let req = await response.json()
            return !req.status || req.status === 'PENDING'
                ? { result: RESULT_STATUS.ONGOING }
                : req.status === 'INVALID'
                ? { result: RESULT_STATUS.FAILED }
                : { result: RESULT_STATUS.SUCCESS }
        }
    }

    const createSessionSuccess = (newdata: any) => {
        //TODO Handle success
    }

    const createSessionError = (error: any) => {
        //TODO Handle ERROR
    }

  //render() function in class components
  return (
      // @ts-ignore
      <gataca-ssibutton
          callback-server={ verifier ? YOUR_CONNECT_HOST: YOUR_CERTIFY_HOST }
          ref={qr}
          qr-role={verifier ? "connect":"certify"}
      />
  )

}
```

### Angular App Integration

TBD

<!-- Auto Generated Below -->


## Properties

| Property                       | Attribute                           | Description                                                                                                                                                                                                                                                                                               | Type                                                                                                        | Default                                                               |
| ------------------------------ | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `autorefresh`                  | `autorefresh`                       | _[Optional]_ Set to refresh the session automatically upon expiration. By default it is false                                                                                                                                                                                                             | `boolean`                                                                                                   | `false`                                                               |
| `autostart`                    | `autostart`                         | _[Optional]_ Set to start polling when button or QR is displayed. By default it is true                                                                                                                                                                                                                   | `boolean`                                                                                                   | `true`                                                                |
| `buttonDCAPIText`              | `button-d-c-a-p-i-text`             | _[Optional]_ In the case of enabling DCAPI button, allows to configure the text displayed                                                                                                                                                                                                                 | `string`                                                                                                    | `'Login with Device Credentials'`                                     |
| `buttonText`                   | `button-text`                       | _[Optional]_ In the case of being a button, modifies its text                                                                                                                                                                                                                                             | `string`                                                                                                    | `'Easy login'`                                                        |
| `byBrandLabel`                 | `by-brand-label`                    | _[Optional]_ String to show "by brand" label                                                                                                                                                                                                                                                              | `string`                                                                                                    | `'by Gataca'`                                                         |
| `callbackServer`               | `callback-server`                   | ***Mandatory just for V1*** Connect/Certify Server where the wallet will send the data                                                                                                                                                                                                                    | `string`                                                                                                    | `undefined`                                                           |
| `checkAppTimeout`              | `check-app-timeout`                 | _[Optional]_ Maximum time window to check if the App is installed                                                                                                                                                                                                                                         | `number`                                                                                                    | `6`                                                                   |
| `checkStatus`                  | --                                  | ***Mandatory*** Check status function to query the current status of the session The function must query a client endpoint to check the status. That endpoint must return an error if the session has expired.                                                                                            | `(id?: string) => Promise<{ result: RESULT_STATUS; data?: any; }>`                                          | `undefined`                                                           |
| `clickInsideBoxLabel`          | `click-inside-box-label`            | _[Optional]_ String to show "click inside" label                                                                                                                                                                                                                                                          | `string`                                                                                                    | `'Click inside the box to'`                                           |
| `createSession`                | --                                  | ***Mandatory*** Create session function to generate a new Session. Must return sessionId and authenticationRequest (the Connect authorization request URL). The wallet deeplink and the Digital Credentials API both read authenticationRequest.                                                          | `() => Promise<{ sessionId: string; authenticationRequest?: string; }>`                                     | `undefined`                                                           |
| `credentialsNotValidatedLabel` | `credentials-not-validated-label`   | _[Optional]_ String to show when credentials not validatedd                                                                                                                                                                                                                                               | `string`                                                                                                    | `'User credentials not validated'`                                    |
| `credsNotValidatedErrorLabel`  | `creds-not-validated-error-label`   | _[Optional]_ String to show "provided credentials not validates" error                                                                                                                                                                                                                                    | `string`                                                                                                    | `"Provided user credentials couldn't be validated"`                   |
| `dynamicLink`                  | `dynamic-link`                      | _[Optional]_ Display a link containing a dynamic link to invoke the wallet if closed                                                                                                                                                                                                                      | `boolean`                                                                                                   | `true`                                                                |
| `enableDcApi`                  | `enable-dc-api`                     | _[Optional]_ Use the W3C Digital Credentials API when the browser allows a supported protocol (org-iso-mdoc, openid4vp-v1-signed, openid4vp-v1-unsigned, openid4vp-v1, openid4vp). The protocol is chosen from the Connect request_uri body. See the package README. Requires fillSession. Default false. | `boolean`                                                                                                   | `false`                                                               |
| `errorCallback`                | --                                  | ***Mandatory*** Callback fired upon session expired or invalid If not set, session error would not be handled An error containing information will be passed as parameter                                                                                                                                 | `(error?: Error) => void`                                                                                   | `undefined`                                                           |
| `failedLoginErrorLabel`        | `failed-login-error-label`          | _[Optional]_ String to show "failed login" error                                                                                                                                                                                                                                                          | `string`                                                                                                    | `'No successful login'`                                               |
| `fillSession`                  | --                                  | ***Mandatory if DC API*** Posts the wallet presentation to the relying party backend. Arguments are the authentication request URL and the credential payload. Return result SUCCESS (1) when Connect accepts it. This path does not call successCallback.                                                | `(request: any, sessionData?: any) => Promise<{ result: RESULT_STATUS; data?: any; }>`                      | `undefined`                                                           |
| `handleCheckAppLoading`        | --                                  | _[Optional]_ Function that runs every time the loading state changes while checking if the App is installed. Only on mobile with v3.                                                                                                                                                                      | `(isCheckingApp?: boolean) => void`                                                                         | `undefined`                                                           |
| `hideBrandTitle`               | `hide-brand-title`                  | _[Optional]_ Boolean to show or not show the gataca brand title                                                                                                                                                                                                                                           | `boolean`                                                                                                   | `false`                                                               |
| `hideQrModalDescription`       | `hide-qr-modal-description`         | _[Optional]_ Boolean to show or not show the QR Modal description                                                                                                                                                                                                                                         | `boolean`                                                                                                   | `false`                                                               |
| `logoSize`                     | `logo-size`                         | _[Optional]_ Size of the logo to display in percentage to the total size [0-1]. 0 means no logo will be displayed. Default is the GATACA logo. Recommended size is around 0.33                                                                                                                            | `number`                                                                                                    | `0`                                                                   |
| `logoSrc`                      | `logo-src`                          | _[Optional]_ Logo to display, just if the logo size is greater than 0. No logo is the GATACA logo.                                                                                                                                                                                                        | `string`                                                                                                    | `undefined`                                                           |
| `modalTitleColor`              | `modal-title-color`                 | _[Optional]_ String to set Modal title color                                                                                                                                                                                                                                                              | `string`                                                                                                    | `'#4745B7'`                                                           |
| `pollingFrequency`             | `polling-frequency`                 | _[Optional]_ Frequency in seconds to check if the session has been validated                                                                                                                                                                                                                              | `number`                                                                                                    | `undefined`                                                           |
| `qrCodeExpiredLabel`           | `qr-code-expired-label`             | _[Optional]_ String to show when qr code expired                                                                                                                                                                                                                                                          | `string`                                                                                                    | `'QR Code expired'`                                                   |
| `qrModalDescription`           | `qr-modal-description`              | _[Optional]_ Modifies the Modal description                                                                                                                                                                                                                                                               | `string`                                                                                                    | `'Sign up or sign in by scanning the QR Code with the Gataca Wallet'` |
| `qrModalTitle`                 | `qr-modal-title`                    | _[Optional]_ Modifies the qr headline title                                                                                                                                                                                                                                                               | `string`                                                                                                    | `'Quick Access'`                                                      |
| `qrRole`                       | `qr-role`                           | ***Mandatory*** Decide if scanning the credential as a verifier to request credentials or as an issuer too issue credentials. Options: connect \| certify                                                                                                                                                 | `string`                                                                                                    | `undefined`                                                           |
| `qrStyle`                      | --                                  | _[Optional]_ Adjust the color styles of the QR                                                                                                                                                                                                                                                            | `{ color: string; bgColor: string; alertBgColor?: string; alertBorderColor?: string; boxShadow?: string; }` | `undefined`                                                           |
| `qrType`                       | `qr-type`                           | _[Optional]_ Sets the qr type. It can be "svg" or "canvas". "svg" by default.                                                                                                                                                                                                                             | `"canvas" \| "svg"`                                                                                         | `'svg'`                                                               |
| `refreshQrLabel`               | `refresh-qr-label`                  | _[Optional]_ String to show "refresh QR" label                                                                                                                                                                                                                                                            | `string`                                                                                                    | `'Refresh QR Code'`                                                   |
| `scanQrLabel`                  | `scan-qr-label`                     | _[Optional]_ String to show "scan QR" label                                                                                                                                                                                                                                                               | `string`                                                                                                    | `'Scan QR Code'`                                                      |
| `sessionTimeout`               | `session-timeout`                   | _[Optional]_ Maximum time window to display the session                                                                                                                                                                                                                                                   | `number`                                                                                                    | `undefined`                                                           |
| `successCallback`              | --                                  | ***Mandatory*** Callback fired upon session correctly verified If not set, session validation wouldn't trigger any action The session data and a possible token will be sent as parameters to the callback                                                                                                | `(data?: any) => void`                                                                                      | `undefined`                                                           |
| `successLoginLabel`            | `success-login-label`               | _[Optional]_ String to show "successful login" label                                                                                                                                                                                                                                                      | `string`                                                                                                    | `'Successful Connection!'`                                            |
| `userNotScanInTimeErrorLabel`  | `user-not-scan-in-time-error-label` | _[Optional]_ String to show "user not scan in time" error                                                                                                                                                                                                                                                 | `string`                                                                                                    | `'User did not scan the QR in the allowed time'`                      |
| `v`                            | `v`                                 | _[Optional]_ If 3, handle deeplink redirects and deprecates (remove) v1 functionality. If not, the create session must be providing both an authentication request and a session Id                                                                                                                       | `string`                                                                                                    | `'3'`                                                                 |
| `waitingStartSessionLabel`     | `waiting-start-session-label`       | _[Optional]_ String to show "waiting start session" label                                                                                                                                                                                                                                                 | `string`                                                                                                    | `'waiting to start a session'`                                        |


## Events

| Event                  | Description                                                                | Type               |
| ---------------------- | -------------------------------------------------------------------------- | ------------------ |
| `gatacaButtonPushed`   | GatacaLoginCompleted event, triggered with session data upon login success | `CustomEvent<any>` |
| `gatacaLoginCompleted` | GatacaLoginCompleted event, triggered with session data upon login success | `CustomEvent<any>` |
| `gatacaLoginFailed`    | GatacaLoginFailed event, triggered with error upon login failure           | `CustomEvent<any>` |


## Methods

### `getSessionData() => Promise<any>`

Retrieve manually the session data on a successful login

#### Returns

Type: `Promise<any>`



### `startMobilePolling() => Promise<void>`

Force manually the start polling

#### Returns

Type: `Promise<void>`



### `stop() => Promise<void>`

Stop manually an ongoing session

#### Returns

Type: `Promise<void>`




## Dependencies

### Used by

 - [gataca-autoqr](../gataca-autoqr)

### Depends on

- [gataca-qr](../gataca-qr)

### Graph
```mermaid
graph TD;
  gataca-ssibutton --> gataca-qr
  gataca-qr --> gataca-qrdisplay
  gataca-autoqr --> gataca-ssibutton
  style gataca-ssibutton fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
