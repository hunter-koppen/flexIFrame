import { createElement, useRef, useEffect, useCallback } from "react";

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

    return (
        <iframe
            ref={iframeRef}
            className={classNames ? `flex-iframe ${classNames}` : "flex-iframe"}
            src={type === "url" ? url : undefined}
            srcDoc={type === "html" ? buildHtmlWithStylesheet(html, additionalStylesheet) : undefined}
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
