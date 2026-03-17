const name = raw.build_name || ''
const stage = raw.build_stage || ''
const dur = duration_format(raw.build_duration)

return `[Job 通知] ${name} - ${action_or_status}
项目: ${project.name}
分支: ${ref}
阶段: ${stage}
耗时: ${dur}
触发: ${user.name}`
