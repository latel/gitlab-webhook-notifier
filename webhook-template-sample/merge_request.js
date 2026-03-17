const oa = raw.object_attributes || {}
const title = oa.title || ''
const src = oa.source_branch || ''
const tgt = oa.target_branch || ''
const url = oa.url || ''
const created = date_format(oa.created_at, 'YYYY-MM-DD HH:mm')

return `[MR 通知] ${action_or_status} - ${title}
项目: ${project.name}
来源: ${src} -> ${tgt}
作者: ${user.name}
链接: ${url}
创建时间: ${created}`
