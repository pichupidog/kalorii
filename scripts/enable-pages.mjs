/**
 * Включает GitHub Pages для репозитория (ветка gh-pages, корень).
 * Токен берётся из переменной окружения GH_TOKEN и нигде не печатается.
 */
const token = process.env.GH_TOKEN
const repo = process.env.GH_REPO ?? 'pichupidog/kalorii'

if (!token) {
  console.error('нет GH_TOKEN')
  process.exit(1)
}

const headers = {
  Authorization: `token ${token}`,
  Accept: 'application/vnd.github+json',
  'User-Agent': 'dsh-deploy',
  'Content-Type': 'application/json',
}

const body = JSON.stringify({ source: { branch: 'gh-pages', path: '/' } })

const created = await fetch(`https://api.github.com/repos/${repo}/pages`, {
  method: 'POST',
  headers,
  body,
})
console.log('create pages:', created.status)
if (!created.ok) {
  const text = await created.text()
  console.log(text.slice(0, 400))
}

const info = await fetch(`https://api.github.com/repos/${repo}/pages`, { headers })
if (info.ok) {
  const data = await info.json()
  console.log('html_url:', data.html_url)
  console.log('status:', data.status)
  console.log('branch:', data.source?.branch, data.source?.path)
} else {
  console.log('pages info:', info.status, (await info.text()).slice(0, 200))
}
