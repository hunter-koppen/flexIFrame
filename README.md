## FlexIFrame

FlexIFrame is a widget that helps you embed an iframe to display external web content inside your app. Configure the URL or HTML and size, control security options (sandbox, referrerPolicy, allow), and use two‑way `window.postMessage` to send/receive data with the embedded page.

## Features

-   Embed external content via a link or HTML
-   Control security options
-   Send messages through the iframe to the embedded page

## Usage

Add the widget to a page, set the URL or HTML, and ensure the target site allows embedding in iframes.

## Message Handlers

When your iframe sends multiple message types simultaneously (e.g. `GetAddress`, `GetState`), using a single response attribute can cause responses to overwrite each other. **Message handlers** solve this by giving each message type its own action and response attribute.

The widget matches handlers based on the `type` field in the JSON message sent from the iframe:

```json
{ "type": "GetAddress", "requestId": "abc123", "payload": { "zipcode": "1234AB" } }
```

The `type` value (`GetAddress`) is matched against the **Event type** configured in each handler. The full JSON message (including `requestId`, `payload`, etc.) is passed to the microflow as the `Event payload` string.

### Setup

1. Create a separate String attribute on your entity for each event type's response
2. In the widget settings under **Messages > Static**, add a handler for each event type:
    - **Event type** — the `type` field value from the iframe's JSON message (e.g. `GetState`)
    - **On event** — the microflow/nanoflow to call (receives the full message as `Event payload`)
    - **Response message** — the attribute where your microflow writes the response (must be unique per handler)
3. Each microflow writes its response to its own attribute, so responses never collide
4. Messages that don't match any handler fall through to the default **On message received** action

## Issues, suggestions and feature requests

https://github.com/hunter-koppen/flexIFrame/issues
