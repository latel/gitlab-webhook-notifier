const oa = raw.object_attributes || {}
const noteType = oa.noteable_type || ''
const note = truncate(oa.note || '', 100)
const url = oa.url || ''

return `[评论通知] ${noteType}
项目: ${project.name}
评论者: ${user.name}
内容: ${note}
链接: ${url}`
