export const loopbackAddress = '127.0.0.1';
export const defaultEditorOrigin = `http://${loopbackAddress}:8787`;

export function editorOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== 'http:' || url.hostname !== loopbackAddress ||
      url.href !== `${url.origin}/` || !Number(url.port)) {
    throw new Error('The editor service URL must be an HTTP origin on 127.0.0.1 with an explicit port.');
  }
  return url;
}
