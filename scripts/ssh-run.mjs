import fs from 'node:fs'
import { Client } from 'ssh2'

/**
 * Запуск команды на сервере по SSH.
 * Параметры берутся из переменных окружения, чтобы не хранить их в файлах:
 *   SSH_HOST, SSH_PORT, SSH_USER, SSH_PASS или SSH_KEY
 *   SSH_CMD — команда (по умолчанию true)
 */
const host = process.env.SSH_HOST
const port = Number(process.env.SSH_PORT ?? '22')
const username = process.env.SSH_USER
const password = process.env.SSH_PASS
const keyPath = process.env.SSH_KEY
const command = process.env.SSH_CMD ?? 'true'

if (!host || !username) {
  console.error('нужны SSH_HOST и SSH_USER')
  process.exit(2)
}

const config = {
  host,
  port,
  username,
  readyTimeout: 25_000,
  ...(keyPath ? { privateKey: fs.readFileSync(keyPath) } : { password }),
}

const connection = new Client()

connection
  .on('ready', () => {
    connection.exec(command, (error, stream) => {
      if (error) {
        console.error('exec error:', error.message)
        connection.end()
        process.exit(1)
      }
      stream
        .on('close', (code) => {
          connection.end()
          process.exit(code ?? 0)
        })
        .on('data', (data) => process.stdout.write(data))
      stream.stderr.on('data', (data) => process.stderr.write(data))
    })
  })
  .on('error', (error) => {
    console.error('ssh error:', error.message)
    process.exit(1)
  })

connection.connect(config)
