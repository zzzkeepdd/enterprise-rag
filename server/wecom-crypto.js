const crypto = require('crypto')

function pkcs7Pad(buf, blockSize = 32) {
  const padLen = blockSize - (buf.length % blockSize)
  const padding = Buffer.alloc(padLen, padLen)
  return Buffer.concat([buf, padding])
}

function pkcs7Unpad(buf) {
  const padLen = buf[buf.length - 1]
  if (padLen < 1 || padLen > 32) throw new Error('Invalid PKCS7 padding')
  return buf.subarray(0, buf.length - padLen)
}

function decodeAESKey(encodingAESKey) {
  return Buffer.from(encodingAESKey + '=', 'base64')
}

function sha1(...args) {
  const sorted = args.sort()
  return crypto.createHash('sha1').update(sorted.join(''), 'utf-8').digest('hex')
}

function verifySignature(token, timestamp, nonce, msgSignature, ...extra) {
  const sig = sha1(token, timestamp, nonce, ...extra)
  return sig === msgSignature
}

function decrypt(encrypted, encodingAESKey, corpId) {
  const key = decodeAESKey(encodingAESKey)
  const iv = key.subarray(0, 16)
  const ciphertext = Buffer.from(encrypted, 'base64')

  const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv)
  decipher.setAutoPadding(false)
  let decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()])
  decrypted = pkcs7Unpad(decrypted)

  const content = decrypted.subarray(16)
  const msgLen = content.readUInt32BE(0)
  const msg = content.subarray(4, 4 + msgLen).toString('utf-8')
  const receivedCorpId = content.subarray(4 + msgLen).toString('utf-8')

  if (corpId && receivedCorpId !== corpId) {
    throw new Error(`CorpId mismatch: expected ${corpId}, got ${receivedCorpId}`)
  }

  return msg
}

function encrypt(msg, encodingAESKey, corpId) {
  const key = decodeAESKey(encodingAESKey)
  const iv = key.subarray(0, 16)

  const random = crypto.randomBytes(16)
  const msgBuf = Buffer.from(msg, 'utf-8')
  const lenBuf = Buffer.alloc(4)
  lenBuf.writeUInt32BE(msgBuf.length, 0)
  const corpIdBuf = Buffer.from(corpId, 'utf-8')

  let raw = Buffer.concat([random, lenBuf, msgBuf, corpIdBuf])
  raw = pkcs7Pad(raw)

  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv)
  cipher.setAutoPadding(false)
  const encrypted = Buffer.concat([cipher.update(raw), cipher.final()])
  return encrypted.toString('base64')
}

function buildReplyXML(encrypted, token, timestamp, nonce) {
  const signature = sha1(token, timestamp, nonce, encrypted)
  return `<xml>
<Encrypt><![CDATA[${encrypted}]]></Encrypt>
<MsgSignature><![CDATA[${signature}]]></MsgSignature>
<TimeStamp>${timestamp}</TimeStamp>
<Nonce><![CDATA[${nonce}]]></Nonce>
</xml>`
}

module.exports = {
  decodeAESKey,
  sha1,
  verifySignature,
  decrypt,
  encrypt,
  buildReplyXML,
}