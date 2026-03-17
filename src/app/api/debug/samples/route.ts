import { NextResponse } from 'next/server'
import { getSupportedVersions } from '@/lib/webhook/version-adapter'
import fs from 'fs'
import path from 'path'

/**
 * Webhook 示例数据列表 API
 *
 * GET /api/debug/samples → 返回可用的版本和示例列表
 * GET /api/debug/samples?version=18.10&file=pipeline.success.json → 返回示例数据内容
 * GET /api/debug/samples?template=pipeline&engine=j2 → 返回示例模板内容
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const version = searchParams.get('version')
  const file = searchParams.get('file')
  const template = searchParams.get('template')
  const engine = searchParams.get('engine')

  // 返回示例模板内容
  if (template && engine) {
    const safeName = `${path.basename(template)}.${path.basename(engine)}`
    const templateDir = path.join(process.cwd(), 'webhook-template-sample')
    const filePath = path.join(templateDir, safeName)

    try {
      const content = fs.readFileSync(filePath, 'utf-8')
      return new Response(content, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      })
    } catch {
      return NextResponse.json(
        { error: 'Template not found' },
        { status: 404 },
      )
    }
  }

  const samplesDir = path.join(process.cwd(), 'webhook-samples')

  // 返回特定示例的内容
  if (version && file) {
    // 防路径穿越
    const safeName = path.basename(file)
    const safeVersion = path.basename(version)
    const filePath = path.join(samplesDir, safeVersion, safeName)

    try {
      const content = fs.readFileSync(filePath, 'utf-8')
      return NextResponse.json(JSON.parse(content))
    } catch {
      return NextResponse.json(
        { error: 'Sample not found' },
        { status: 404 },
      )
    }
  }

  // 返回索引
  try {
    const indexPath = path.join(samplesDir, 'index.json')
    const index = JSON.parse(fs.readFileSync(indexPath, 'utf-8'))

    // 同时附上系统支持的版本
    const supportedVersions = getSupportedVersions()

    return NextResponse.json({
      ...index,
      supportedVersions,
    })
  } catch {
    return NextResponse.json({
      versions: [],
      samples: {},
      supportedVersions: getSupportedVersions(),
    })
  }
}
