/**
 * Web build: the same player page in an iframe, talking over postMessage.
 */
import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { parseEvent, playerPage, type PlayerHandle, type PlayerViewProps } from './protocol';

export const PlayerView = forwardRef<PlayerHandle, PlayerViewProps>(function PlayerView({ init, onEvent, testID }, ref) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [html] = useState(() => playerPage(init));
  const handler = useRef(onEvent);
  handler.current = onEvent;
  useImperativeHandle(ref, () => ({
    send: (command) => frame.current?.contentWindow?.postMessage({ spotter3dCommand: command }, '*'),
  }));
  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      const event = parseEvent((e.data as { spotter3d?: string } | null)?.spotter3d);
      if (event) handler.current(event);
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, []);
  return (
    <iframe
      ref={frame}
      data-testid={testID}
      title="3D exercise"
      srcDoc={html}
      sandbox="allow-scripts allow-same-origin"
      style={{ border: 0, width: '100%', height: '100%', display: 'block', background: 'transparent' }}
    />
  );
});
