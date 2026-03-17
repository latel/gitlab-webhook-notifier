import { NextResponse } from 'next/server'
import { getBuiltinFunctionsMeta } from '@/lib/template/builtin-functions'

/**
 * GET /api/debug/functions
 * 返回所有内置模板函数的元数据
 */
export async function GET() {
  const meta = getBuiltinFunctionsMeta()
  return NextResponse.json(meta)
}
