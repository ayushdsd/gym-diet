/**
 * The 3D player in a WebView. The page is bundled in the app (playerHtml.ts); only the exercise files
 * come from our API, and the WebView's cache keeps them. The WebView never navigates anywhere else.
 */
import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { API_BASE_URL } from '../../config/api';
import { parseEvent, playerPage, type PlayerHandle, type PlayerViewProps } from './protocol';

export const PlayerView = forwardRef<PlayerHandle, PlayerViewProps>(function PlayerView({ init, onEvent, testID }, ref) {
  const web = useRef<WebView>(null);
  // The page is made once. Later changes go in as commands, so the player never reloads.
  const [html] = useState(() => playerPage(init));
  useImperativeHandle(ref, () => ({
    send: (command) => {
      web.current?.injectJavaScript(`window.spotter3d&&window.spotter3d(${JSON.stringify(command)});true;`);
    },
  }));
  return (
    <WebView
      ref={web}
      testID={testID}
      source={{ html, baseUrl: `${API_BASE_URL}/3d/` }}
      originWhitelist={['*']}
      onShouldStartLoadWithRequest={(req) => req.url.startsWith('about:') || req.url === `${API_BASE_URL}/3d/`}
      onMessage={(e: WebViewMessageEvent) => {
        const event = parseEvent(e.nativeEvent.data);
        if (event) onEvent(event);
      }}
      onRenderProcessGone={() => onEvent({ type: 'error', during: 'crash', message: 'render process gone' })}
      onContentProcessDidTerminate={() => onEvent({ type: 'error', during: 'crash', message: 'content process ended' })}
      onError={() => onEvent({ type: 'error', during: 'load', message: 'page did not load' })}
      javaScriptEnabled
      domStorageEnabled={false}
      cacheEnabled
      cacheMode="LOAD_DEFAULT"
      allowFileAccess={false}
      allowsInlineMediaPlayback
      setSupportMultipleWindows={false}
      scrollEnabled={false}
      bounces={false}
      overScrollMode="never"
      textZoom={100}
      androidLayerType="hardware"
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      style={s.web}
      containerStyle={s.web}
    />
  );
});

const s = StyleSheet.create({
  web: { flex: 1, backgroundColor: 'transparent' },
});
