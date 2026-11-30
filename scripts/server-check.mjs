import fs from 'node:fs'

const source = fs.readFileSync('/opt/push/push-server.mjs')
const hex = source.toString('hex')
console.log('Завтрак (UTF-8):', hex.includes('d097d0b0d0b2d182d180d0b0d0ba') ? 'OK' : 'BROKEN')
console.log('Перекус (UTF-8):', hex.includes('d09fd0b5d180d0b5d0bad183d181') ? 'OK' : 'BROKEN')

const data = JSON.parse(fs.readFileSync('/opt/push/data.json', 'utf8'))
const devices = Object.values(data.devices ?? {})
console.log('устройств:', devices.length)
for (const device of devices) {
  console.log('  tz:', device.timeZone, '| напоминаний:', device.reminders.length, '| обновлено:', new Date(device.updatedAt).toISOString())
}
