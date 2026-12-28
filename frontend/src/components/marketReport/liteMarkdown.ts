function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function renderInline(value: string): string {
  return escapeHtml(value)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
}

export function renderLiteMarkdown(value: string): string {
  const lines = value.replace(/\r\n/g, '\n').split('\n')
  const html: string[] = []
  let listOpen = false

  const closeList = () => {
    if (listOpen) {
      html.push('</ul>')
      listOpen = false
    }
  }

  for (const line of lines) {
    const heading = /^(#{1,3})\s+(.+)$/.exec(line)
    if (heading) {
      closeList()
      const level = heading[1].length + 2
      html.push(`<h${level}>${renderInline(heading[2])}</h${level}>`)
      continue
    }

    const item = /^\s*[-*]\s+(.+)$/.exec(line)
    if (item) {
      if (!listOpen) {
        html.push('<ul>')
        listOpen = true
      }
      html.push(`<li>${renderInline(item[1])}</li>`)
      continue
    }

    closeList()
    if (line.trim() === '') {
      html.push('<br />')
      continue
    }
    html.push(`<p>${renderInline(line)}</p>`)
  }

  closeList()
  return html.join('')
}
