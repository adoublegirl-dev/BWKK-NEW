/**
 * 图片压缩工具
 * 
 * 策略：
 * - 接单图片：最大宽高 1920px，质量 0.8，输出 JPEG
 * - 头像图片：最大宽高 512px，质量 0.85，输出 JPEG
 */

export function compressImage(file, options = {}) {
  const {
    maxWidth = 1920,
    maxHeight = 1920,
    quality = 0.8,
  } = options

  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      resolve(file)
      return
    }

    if (file.type === 'image/gif') {
      resolve(file)
      return
    }

    const img = new Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(url)

      const originalWidth = img.naturalWidth
      const originalHeight = img.naturalHeight

      let targetWidth = originalWidth
      let targetHeight = originalHeight

      if (targetWidth > maxWidth || targetHeight > maxHeight) {
        const ratio = Math.min(maxWidth / targetWidth, maxHeight / targetHeight)
        targetWidth = Math.round(targetWidth * ratio)
        targetHeight = Math.round(targetHeight * ratio)
      }

      const canvas = document.createElement('canvas')
      canvas.width = targetWidth
      canvas.height = targetHeight

      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, targetWidth, targetHeight)
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight)

      const dataUrl = canvas.toDataURL('image/jpeg', quality)

      const byteString = atob(dataUrl.split(',')[1])
      const ab = new ArrayBuffer(byteString.length)
      const ia = new Uint8Array(ab)
      for (let i = 0; i < byteString.length; i++) {
        ia[i] = byteString.charCodeAt(i)
      }

      const compressedFile = new File([ab], file.name.replace(/\.\w+$/, '.jpg'), {
        type: 'image/jpeg',
        lastModified: Date.now()
      })

      if (compressedFile.size >= file.size) {
        console.log(`[compress] 压缩后更大，使用原文件: ${(file.size / 1024).toFixed(1)}KB`)
        resolve(file)
        return
      }

      const ratioPercent = ((1 - compressedFile.size / file.size) * 100).toFixed(1)
      console.log(
        `[compress] ${file.name}: ${originalWidth}x${originalHeight} -> ${targetWidth}x${targetHeight}, ` +
        `${(file.size / 1024).toFixed(1)}KB -> ${(compressedFile.size / 1024).toFixed(1)}KB (${ratioPercent}% saved)`
      )

      resolve(compressedFile)
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      console.warn('[compress] 图片加载失败，使用原文件')
      resolve(file)
    }

    img.src = url
  })
}

export async function compressTaskImage(file) {
  return compressImage(file, { maxWidth: 1920, maxHeight: 1920, quality: 0.8 })
}

export async function compressAvatarImage(file) {
  return compressImage(file, { maxWidth: 512, maxHeight: 512, quality: 0.85 })
}
