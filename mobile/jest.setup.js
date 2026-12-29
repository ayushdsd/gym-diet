/* global jest */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

// No network in tests: anything that fetches gets "offline" unless a test mocks fetch itself.
global.fetch = jest.fn(() => Promise.reject(new Error('offline')));

// The 3D player page is a large generated string; tests only need its marker.
jest.mock('./components/three-d/playerHtml', () => ({
  PLAYER_HTML: '<html><body><!--SPOTTER_3D_INIT--><script>player</script></body></html>',
}));

// A stand-in WebView: records the JavaScript the app sends and lets tests deliver player messages
// through the onMessage prop of the element with the WebView's testID.
jest.mock('react-native-webview', () => {
  const React = require('react');
  const { View } = require('react-native');
  const injected = [];
  const WebView = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({ injectJavaScript: (js) => injected.push(js) }));
    return React.createElement(View, { testID: props.testID, onMessage: props.onMessage, source: props.source, onRenderProcessGone: props.onRenderProcessGone });
  });
  return { WebView, default: WebView, __injected: injected };
});
