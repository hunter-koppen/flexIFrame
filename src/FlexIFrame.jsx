import { createElement, useCallback } from "react";

import { IFrameComponent } from "./components/IFrame";
import "./ui/FlexIFrame.css";

export function FlexIFrame(props) {
    const {
        url,
        html,
        additionalStylesheet,
        type,
        width,
        height,
        title,
        messageToSend,
        onMessageReceived,
        messageHandlers,
        timerInterval,
        onTimer,
        timerResponse,
        allow,
        referrerPolicy,
        sandbox,
        loading,
        onLoad
    } = props;

    const handleMessageReceived = useCallback(
        message => {
            let messageType = null;
            let handled = false;

            // Extract type from message
            if (typeof message === "object" && message.type) {
                messageType = message.type;
            } else if (typeof message === "string") {
                try {
                    const parsed = JSON.parse(message);
                    if (parsed?.type) {
                        messageType = parsed.type;
                    }
                } catch (e) {
                    // Not JSON, no type to match
                }
            }

            // Try matching a specific handler
            if (messageType && messageHandlers?.length > 0) {
                const handler = messageHandlers.find(h => h.eventType === messageType);
                if (handler?.onEvent?.canExecute) {
                    const value = typeof message === "object" ? JSON.stringify(message) : message;
                    handler.onEvent.execute({ eventPayload: value });
                    handled = true;
                }
            }

            // Fall through to default handler
            if (!handled && onMessageReceived?.canExecute) {
                const value = typeof message === "object" ? JSON.stringify(message) : message;
                onMessageReceived.execute({ messageReceived: value });
            }
        },
        [messageHandlers, onMessageReceived]
    );

    const handleTimer = useCallback(() => {
        if (onTimer?.canExecute) {
            onTimer.execute();
        }
    }, [onTimer]);

    const handleLoad = useCallback(() => {
        if (onLoad) {
            onLoad.execute();
        }
    }, [onLoad]);

    return (
        <IFrameComponent
            url={type === "url" ? url?.value : undefined}
            html={type === "html" ? html?.value : undefined}
            additionalStylesheet={additionalStylesheet?.value}
            type={type}
            title={title?.value || "flex-iframe"}
            width={width?.value || "100%"}
            height={height?.value || "100%"}
            messageToSend={messageToSend}
            messageHandlers={messageHandlers}
            timerInterval={timerInterval?.value}
            onTimer={handleTimer}
            timerResponse={timerResponse}
            onMessage={handleMessageReceived}
            classNames={props.class}
            allow={allow}
            referrerPolicy={referrerPolicy}
            sandbox={sandbox}
            loading={loading}
            onLoad={handleLoad}
        />
    );
}
