import { describe, it, expect, vi, beforeEach } from 'vitest'
import fs from 'fs'
import path from 'path'

// 验证示例模板文件完整性
describe('webhook-template-sample 文件完整性', () => {
  const templateDir = path.join(process.cwd(), 'webhook-template-sample')
  const expectedFiles = [
    'pipeline.j2', 'pipeline.js',
    'pipeline.job.j2', 'pipeline.job.js',
    'push.j2', 'push.js',
    'tag_push.j2', 'tag_push.js',
    'merge_request.j2', 'merge_request.js',
    'issue.j2', 'issue.js',
    'note.j2', 'note.js',
  ]

  it.each(expectedFiles)('存在模板文件: %s', (file) => {
    const filePath = path.join(templateDir, file)
    expect(fs.existsSync(filePath)).toBe(true)
    const content = fs.readFileSync(filePath, 'utf-8')
    expect(content.trim().length).toBeGreaterThan(0)
  })
})

// 验证 index.json templateKey 字段
describe('webhook-samples/index.json templateKey', () => {
  const indexPath = path.join(process.cwd(), 'webhook-samples', 'index.json')
  const index = JSON.parse(fs.readFileSync(indexPath, 'utf-8'))

  it('所有 sample 都有 templateKey 字段', () => {
    for (const version of Object.keys(index.samples)) {
      for (const sample of index.samples[version]) {
        expect(sample).toHaveProperty('templateKey')
        expect(typeof sample.templateKey).toBe('string')
        expect(sample.templateKey.length).toBeGreaterThan(0)
      }
    }
  })

  it('job 事件的 templateKey 为 pipeline.job', () => {
    const samples1810 = index.samples['18.10']
    const jobSample = samples1810.find((s: { file: string }) => s.file === 'job.success.json')
    expect(jobSample?.templateKey).toBe('pipeline.job')
  })

  it('pipeline 事件的 templateKey 为 pipeline', () => {
    const samples1810 = index.samples['18.10']
    const pipelineSample = samples1810.find((s: { file: string }) => s.file === 'pipeline.success.json')
    expect(pipelineSample?.templateKey).toBe('pipeline')
  })
})

// 验证 API 模板加载
describe('GET /api/debug/samples — 模板加载', () => {
  // 因为这是 Next.js API Route，需要 mock fs 或直接测试路由逻辑
  // 这里测试模板文件能被正确读取
  const templateDir = path.join(process.cwd(), 'webhook-template-sample')

  it('能读取存在的 j2 模板', () => {
    const content = fs.readFileSync(path.join(templateDir, 'pipeline.j2'), 'utf-8')
    expect(content).toContain('project.name')
    expect(content).toContain('action_or_status')
  })

  it('能读取存在的 js 模板', () => {
    const content = fs.readFileSync(path.join(templateDir, 'pipeline.js'), 'utf-8')
    expect(content).toContain('project.name')
    expect(content).toContain('return')
  })

  it('不存在的模板路径应该不存在', () => {
    const filePath = path.join(templateDir, 'nonexistent.j2')
    expect(fs.existsSync(filePath)).toBe(false)
  })

  it('每个 templateKey 都有对应的 j2 和 js 模板文件', () => {
    const indexPath = path.join(process.cwd(), 'webhook-samples', 'index.json')
    const index = JSON.parse(fs.readFileSync(indexPath, 'utf-8'))

    const templateKeys = new Set<string>()
    for (const version of Object.keys(index.samples)) {
      for (const sample of index.samples[version]) {
        templateKeys.add(sample.templateKey)
      }
    }

    for (const key of templateKeys) {
      expect(fs.existsSync(path.join(templateDir, `${key}.j2`))).toBe(true)
      expect(fs.existsSync(path.join(templateDir, `${key}.js`))).toBe(true)
    }
  })
})
