const oa = raw.object_attributes || {}
const title = oa.title || ''
const state = oa.state || ''
const url = oa.url || ''

return `[Issue 通知] ${action_or_status} - ${title}
项目: ${project.name}
状态: ${state}
作者: ${user.name}
链接: ${url}`
