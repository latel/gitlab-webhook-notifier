const status = action_or_status
const dur = duration_format(raw.object_attributes?.duration)
const stages = (raw.object_attributes?.stages || []).join(', ')
const url = raw.object_attributes?.url || ''

return `[流水线通知] ${status}
项目: ${project.name}
分支: ${ref}
触发: ${user.name}
耗时: ${dur}
阶段: ${stages}
链接: ${url}`
