import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';
import type { Moment } from '../models';
import { theme as t } from '../components/theme';
import editorHtml from './editorHtml';
import { FileAssembler, importScript, noticeScript, parseMessage, type ReceivedFile } from './bridge';

const BASE = 'https://postroulette.local/';

// The full timeline editor (clips, sound, voiceover, text, stickers, 34 looks, export),
// shared with the website and shown full screen inside the app.
export function StudioScreen({ moments = [], onClose }: { moments?: Moment[]; onClose: () => void }) {
  const web = useRef<WebView>(null), files = useRef(new FileAssembler()), handedOver = useRef(false);
  const [loading, setLoading] = useState(true);

  async function handOver() {
    if (handedOver.current || !moments.length) return; handedOver.current = true;
    try {
      const items = [];
      for (const m of moments.slice(0, 20)) items.push({ name: m.id + '.jpg', mime: 'image/jpeg', base64: await FileSystem.readAsStringAsync(m.uri, { encoding: FileSystem.EncodingType.Base64 }) });
      web.current?.injectJavaScript(importScript(items));
    } catch { web.current?.injectJavaScript(noticeScript('Those photos could not open here. Add them with + on the timeline.')); }
  }

  async function deliver(file: ReceivedFile) {
    const uri = (FileSystem.cacheDirectory || FileSystem.documentDirectory) + file.name;
    await FileSystem.writeAsStringAsync(uri, file.base64, { encoding: FileSystem.EncodingType.Base64 });
    if (file.action === 'share') {
      if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
      await Sharing.shareAsync(uri, { mimeType: file.mime, dialogTitle: 'Share your post' });
      return;
    }
    // Ask only for permission to add to Photos, not to read the library.
    const permission = await MediaLibrary.requestPermissionsAsync(true);
    if (!permission.granted) throw new Error('Allow Post Roulette to add to Photos in Settings, or use Share instead.');
    await MediaLibrary.saveToLibraryAsync(uri);
    web.current?.injectJavaScript(noticeScript('Saved to your Photos.'));
  }

  function onMessage(event: WebViewMessageEvent) {
    const message = parseMessage(event.nativeEvent.data); if (!message) return;
    if (message.type === 'ready') { setLoading(false); void handOver(); return; }
    if (message.type === 'close') { onClose(); return; }
    try {
      const file = files.current.receive(message);
      if (file) deliver(file).catch(error => Alert.alert('Your post was not saved', String(error?.message || error)));
    } catch (error: any) { Alert.alert('Export did not finish', String(error?.message || error)); }
  }

  return <SafeAreaView style={s.screen} edges={['top', 'left', 'right']}>
    <WebView
      ref={web}
      source={{ html: editorHtml, baseUrl: BASE }}
      originWhitelist={['*']}
      onMessage={onMessage}
      javaScriptEnabled
      domStorageEnabled
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      mediaCapturePermissionGrantType="grant"
      allowsBackForwardNavigationGestures={false}
      bounces={false}
      style={s.web}
      // Links to other sites (fonts are fetched, not navigated) open in Safari.
      onShouldStartLoadWithRequest={request => {
        if (request.url.startsWith(BASE) || request.url.startsWith('about:') || request.url.startsWith('blob:') || request.url.startsWith('data:')) return true;
        void Linking.openURL(request.url).catch(() => {}); return false;
      }}
      onError={() => Alert.alert('The editor could not open', 'Close it and try again.')}
    />
    {loading && <View style={s.loading} pointerEvents="none"><ActivityIndicator color={t.lime} /><Text style={s.text}>Opening the editor…</Text></View>}
  </SafeAreaView>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#07090a' },
  web: { flex: 1, backgroundColor: '#07090a' },
  loading: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', gap: 14, backgroundColor: '#07090a' },
  text: { color: t.muted, fontSize: 13 },
});
