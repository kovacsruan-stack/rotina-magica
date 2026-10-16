/**
 * Processamento seguro e compressão no cliente de fotos de perfil infantil
 */
export async function processChildPhoto(file: File): Promise<string> {
  const validMimes = ['image/jpeg', 'image/png', 'image/webp'];

  if (!validMimes.includes(file.type)) {
    throw new Error('Apenas imagens nos formatos JPEG, PNG ou WebP são aceitas.');
  }

  // Prevenção contra arquivos excessivamente grandes antes de ler
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('O arquivo original excede o limite máximo de 8 MB.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Erro ao ler arquivo da imagem.'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato ou conteúdo de imagem inválido.'));
      img.onload = () => {
        try {
          const maxDim = 256;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > maxDim) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            }
          } else {
            if (height > maxDim) {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Falha ao inicializar contexto gráfico para processamento.'));
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);
          // Compress to JPEG with 0.82 quality
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.82);

          if (compressedDataUrl.length > 350_000) {
            reject(new Error('A imagem comprimida ainda excede o limite permitido. Tente uma foto menor.'));
            return;
          }

          resolve(compressedDataUrl);
        } catch (err) {
          reject(new Error('Erro durante o redimensionamento da foto.'));
        }
      };

      img.src = e.target?.result as string;
    };

    reader.readAsDataURL(file);
  });
}
