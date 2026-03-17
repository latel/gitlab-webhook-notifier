const count = raw.total_commits_count || 0
const commits = (raw.commits || [])
  .map(c => `- ${truncate(c.message, 60)} (${c.author.name})`)
  .join('\n')

return `[Push 通知] ${project.name}
分支: ${ref}
推送者: ${user.name}
提交数: ${count}
${commits}`
