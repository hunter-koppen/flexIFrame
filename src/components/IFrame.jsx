import { createElement, useCallback, useEffect, useRef } from "react";

export function IFrameComponent({
    classNames,
    url,
    html,
    additionalStylesheet,
    type,
    width,
    height,
    title,
    messageToSend,
    messageHandlers,
    timerInterval,
    onTimer,
    timerResponse,
    onMessage,
    allow,
    referrerPolicy,
    sandbox,
    loading,
    onLoad
}) {
    const iframeRef = useRef(null);

    // Refs to hold latest callbacks without triggering effect re-runs
    const onMessageRef = useRef(onMessage);
    useEffect(() => {
        onMessageRef.current = onMessage;
    }, [onMessage]);

    const onLoadRef = useRef(onLoad);
    useEffect(() => {
        onLoadRef.current = onLoad;
    }, [onLoad]);

    const onTimerRef = useRef(onTimer);
    useEffect(() => {
        onTimerRef.current = onTimer;
    }, [onTimer]);

    useEffect(() => {
        let intervalId;
        if (timerInterval && timerInterval > 0) {
            intervalId = setInterval(() => {
                if (onTimerRef.current) onTimerRef.current();
            }, timerInterval);
        }
        return () => clearInterval(intervalId);
    }, [timerInterval]);

    const prevTimerResponseRef = useRef(undefined);

    useEffect(() => {
        // Initialize on first run — don't send the value already stored in the attribute
        if (prevTimerResponseRef.current === undefined) {
            prevTimerResponseRef.current = timerResponse?.value ?? null;
            return;
        }

        const current = timerResponse?.value;
        if (!current || current === prevTimerResponseRef.current || !iframeRef.current) return;
        prevTimerResponseRef.current = current;

        let message = current;
        try {
            const parsed = JSON.parse(current);
            if (parsed && typeof parsed === "object") {
                message = parsed;
            }
        } catch (e) {
            // Not JSON, send as-is
        }

        if (type === "url" && url) {
            try {
                const targetOrigin = new URL(url).origin;
                iframeRef.current.contentWindow.postMessage(message, targetOrigin);
            } catch (error) {
                console.error("Invalid URL provided, cannot post timer response:", url, error);
            }
        } else if (type === "html") {
            iframeRef.current.contentWindow.postMessage(message, "*");
        }
    });

    const buildHtmlWithStylesheet = (rawHtml, href) => {
        if (!rawHtml || !href) {
            return rawHtml;
        }

        const linkTag = `<link rel="stylesheet" href="${href}">`;

        if (/<head[^>]*>/i.test(rawHtml)) {
            return rawHtml.replace(/<head([^>]*)>/i, `<head$1>${linkTag}`);
        }

        if (/<html[^>]*>/i.test(rawHtml)) {
            return rawHtml.replace(/<html([^>]*)>/i, `<html$1><head>${linkTag}</head>`);
        }

        if (/<body[^>]*>/i.test(rawHtml)) {
            return rawHtml.replace(/<body([^>]*)>/i, `<head>${linkTag}</head><body$1>`);
        }

        return `<head>${linkTag}</head>${rawHtml}`;
    };

    useEffect(() => {
        if (messageToSend?.value && iframeRef.current) {
            let message = messageToSend.value;
            try {
                const parsed = JSON.parse(message);
                if (parsed && typeof parsed === "object") {
                    message = parsed;
                }
            } catch (error) {
                // Not a JSON string, ensure message remains as is
            }

            if (type === "url" && url) {
                try {
                    const targetOrigin = new URL(url).origin;
                    iframeRef.current.contentWindow.postMessage(message, targetOrigin);
                } catch (error) {
                    console.error("Invalid URL provided, cannot post message:", url, error);
                }
            } else if (type === "html") {
                iframeRef.current.contentWindow.postMessage(message, "*");
            }
        }
    }, [messageToSend, url, type]);

    // Monitor handler response attributes and send changes to iframe
    const prevResponsesRef = useRef(null);

    useEffect(() => {
        if (!messageHandlers?.length || !iframeRef.current) return;

        // Initialize on first run (don't send stored values)
        if (prevResponsesRef.current === null) {
            prevResponsesRef.current = new Map();
            messageHandlers.forEach((handler, index) => {
                prevResponsesRef.current.set(index, handler.responseMessage?.value);
            });
            return;
        }

        // Detect changes and send responses to iframe
        messageHandlers.forEach((handler, index) => {
            const currentValue = handler.responseMessage?.value;
            const prevValue = prevResponsesRef.current.get(index);

            if (currentValue && currentValue !== prevValue) {
                prevResponsesRef.current.set(index, currentValue);

                let message = currentValue;
                try {
                    const parsed = JSON.parse(currentValue);
                    if (parsed && typeof parsed === "object") {
                        message = parsed;
                    }
                } catch (e) {
                    // Not JSON, send as-is
                }

                if (type === "url" && url) {
                    try {
                        const targetOrigin = new URL(url).origin;
                        iframeRef.current.contentWindow.postMessage(message, targetOrigin);
                    } catch (error) {
                        console.error("Invalid URL provided, cannot post response:", url, error);
                    }
                } else if (type === "html") {
                    iframeRef.current.contentWindow.postMessage(message, "*");
                }
            }
        });
    });

    useEffect(() => {
        let expectedOrigin;
        if (type === "url" && url) {
            try {
                expectedOrigin = new URL(url).origin;
            } catch (error) {
                // if the url is not valid, we can't check the origin, so we shouldn't listen for messages
                console.error("Invalid URL provided to IFrameComponent:", url, error);
            }
        }

        const handleMessage = event => {
            // Check if the message comes from our iframe
            if (iframeRef.current && event.source === iframeRef.current.contentWindow) {
                // For URL type, strictly match origin
                if (type === "url" && expectedOrigin && event.origin !== expectedOrigin) {
                    return;
                }

                console.log("Received message from iframe:", event.data);
                onMessageRef.current(event.data);
            }
        };

        window.addEventListener("message", handleMessage);

        return () => {
            window.removeEventListener("message", handleMessage);
        };
    }, [url, type]); // eslint-disable-line react-hooks/exhaustive-deps

    const handleIframeLoad = useCallback(() => {
        if (onLoadRef.current) {
            onLoadRef.current();
        }
    }, []);

    const src = type === "url" ? url : undefined;
    const srcDoc = type === "html" ? buildHtmlWithStylesheet(html, additionalStylesheet) : undefined;

    // Changing src or srcDoc of a mounted iframe navigates it, and that navigation adds an entry to the page's
    // session history. The Mendix React client closes a page with history.back(), which then steps back inside
    // the iframe instead of closing the page. A new iframe element loads its first document without a history
    // entry, so the key remounts the iframe whenever its content changes.
    return (
        <iframe
            key={src ?? srcDoc ?? ""}
            ref={iframeRef}
            className={classNames ? `flex-iframe ${classNames}` : "flex-iframe"}
            src={src}
            srcDoc={srcDoc}
            title={title}
            style={{ width, height }}
            {...(allow && { allow })}
            {...(referrerPolicy && { referrerPolicy })}
            {...(sandbox && { sandbox })}
            {...(loading && { loading })}
            onLoad={handleIframeLoad}
        />
    );
}
