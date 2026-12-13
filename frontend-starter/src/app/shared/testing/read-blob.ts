/**
 * jsdom ne fournit pas `Blob.arrayBuffer()` : lecture d'un Blob via
 * `FileReader`, pour vérifier les octets produits dans les tests.
 */
export function readBytes(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}
