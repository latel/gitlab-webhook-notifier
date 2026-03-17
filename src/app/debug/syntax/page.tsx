'use client'

import { useState, useEffect } from 'react'
import { NavBar } from '@/components/nav-bar'

// ─── 语法条目类型 ───

interface SyntaxExample {
  title: string
  code: string
  output?: string
  note?: string
}

interface SyntaxItem {
  id: string
  title: string
  description: string
  examples: SyntaxExample[]
}

// ─── 内置函数类型（与 API 返回一致） ───

interface ParamMeta {
  name: string
  type: string
  description: string
  optional?: boolean
  default?: string
}

interface ExampleMeta {
  code: string
  output: string
}

interface FunctionMeta {
  name: string
  description: string
  params: ParamMeta[]
  returns: string
  examples: ExampleMeta[]
}

// ─── 常见语法静态数据（GitLab 18.10 真实字段） ───

const SYNTAX_ITEMS: SyntaxItem[] = [
  {
    id: 'variable-output',
    title: '变量输出',
    description: '使用双花括号 {{ }} 输出变量值。支持点号访问嵌套对象属性。',
    examples: [
      {
        title: '基础变量',
        code: '{{ object_kind }}',
        output: 'pipeline',
        note: '输出顶层字段值',
      },
      {
        title: '嵌套对象属性',
        code: '{{ user.name }}',
        output: 'Administrator',
        note: '用点号访问嵌套属性',
      },
      {
        title: '深层嵌套',
        code: '{{ project.path_with_namespace }}',
        output: 'group/project',
      },
      {
        title: '嵌套对象链',
        code: '{{ commit.author.name }}',
        output: 'User',
        note: '可以连续用点号深入多层',
      },
    ],
  },
  {
    id: 'array-access',
    title: '数组取值',
    description: '使用方括号 [index] 按索引访问数组元素，或使用 first / last 过滤器。',
    examples: [
      {
        title: '按索引取值',
        code: '{{ builds[0].name }}',
        output: 'build-job',
        note: '索引从 0 开始',
      },
      {
        title: '获取 commit 标题',
        code: '{{ commits[0].title }}',
        output: 'feat: add new feature',
        note: 'push 事件的 commits 数组',
      },
      {
        title: '取标签名称',
        code: '{{ labels[0].title }}',
        output: 'bug',
        note: 'issue 事件的 labels 数组',
      },
      {
        title: 'first 过滤器',
        code: '{{ object_attributes.stages | first }}',
        output: 'build',
        note: '获取数组第一个元素',
      },
      {
        title: 'last 过滤器',
        code: '{{ object_attributes.stages | last }}',
        output: 'deploy',
        note: '获取数组最后一个元素',
      },
    ],
  },
  {
    id: 'conditionals',
    title: '条件判断',
    description: '使用 {% if %} / {% elif %} / {% else %} / {% endif %} 进行条件分支。',
    examples: [
      {
        title: '基础条件判断',
        code: `{% if object_attributes.status == "failed" %}
❌ 流水线失败
{% elif object_attributes.status == "success" %}
✅ 流水线成功
{% else %}
⏳ 流水线进行中
{% endif %}`,
        note: '根据流水线状态输出不同图标',
      },
      {
        title: '检查字段是否存在',
        code: `{% if object_attributes.description %}
描述: {{ object_attributes.description }}
{% endif %}`,
        note: '字段为空或不存在时跳过',
      },
      {
        title: '布尔值判断',
        code: `{% if object_attributes.confidential %}
🔒 机密 Issue
{% endif %}`,
        note: '直接判断布尔类型字段',
      },
    ],
  },
  {
    id: 'loops',
    title: '数组循环',
    description: '使用 {% for item in array %} 遍历数组。循环内可用 loop.index（从 1 开始）等变量。',
    examples: [
      {
        title: '遍历 builds',
        code: `{% for build in builds %}
{{ build.name }}: {{ build.status }}
{% endfor %}`,
        output: `build-job: success
test-job: success
deploy-job: success`,
      },
      {
        title: '使用 loop.index',
        code: `{% for stage in object_attributes.stages %}
{{ loop.index }}. {{ stage }}
{% endfor %}`,
        output: `1. build
2. test
3. deploy`,
        note: 'loop.index 从 1 开始计数',
      },
      {
        title: '遍历 commits',
        code: `{% for c in commits %}
• {{ c.title }} ({{ c.author.name }})
{% endfor %}`,
        output: '• feat: add new feature (Jordi Mallach)',
        note: 'push 事件中的提交列表',
      },
    ],
  },
  {
    id: 'filters',
    title: '过滤器管道',
    description: '使用 | 管道符将值传给过滤器进行转换。可链式调用多个过滤器。',
    examples: [
      {
        title: '数组拼接',
        code: '{{ object_attributes.stages | join(\', \') }}',
        output: 'build, test, deploy',
        note: 'join 将数组元素用分隔符连接',
      },
      {
        title: '默认值',
        code: '{{ object_attributes.description | default(\'无描述\') }}',
        note: '字段不存在或为空时使用默认值',
      },
      {
        title: '大小写转换',
        code: '{{ object_attributes.status | upper }}',
        output: 'FAILED',
        note: 'upper 转大写，lower 转小写',
      },
      {
        title: '截取长度',
        code: '{{ commit.message | truncate(20) }}',
        output: 'feat: add new fea...',
        note: '超过指定长度时截断并加省略号',
      },
      {
        title: '链式过滤器',
        code: '{{ object_attributes.stages | join(\', \') | upper }}',
        output: 'BUILD, TEST, DEPLOY',
        note: '多个过滤器从左到右依次执行',
      },
    ],
  },
]

// ─── 构建函数签名 ───

function buildSignature(fn: FunctionMeta): string {
  const params = fn.params
    .map((p) => {
      const opt = p.optional ? '?' : ''
      const def = p.default ? ` = ${p.default}` : ''
      return `${p.name}${opt}: ${p.type}${def}`
    })
    .join(', ')
  return `${fn.name}(${params})`
}

// ─── 页面组件 ───

export default function SyntaxGuidePage() {
  const [functions, setFunctions] = useState<FunctionMeta[]>([])
  const [activeId, setActiveId] = useState<string>('')

  // 加载内置函数元数据
  useEffect(() => {
    fetch('/api/debug/functions')
      .then((r) => r.json())
      .then((data: FunctionMeta[]) => setFunctions(data))
      .catch(() => {})
  }, [])

  // 监听滚动，高亮当前可见的 section
  useEffect(() => {
    // 收集所有需要监听的 ID：语法条目 + 函数条目
    const allIds = [
      ...SYNTAX_ITEMS.map((s) => s.id),
      ...functions.map((f) => f.name),
    ]

    if (allIds.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id)
          }
        }
      },
      { rootMargin: '-80px 0px -60% 0px', threshold: 0 },
    )

    for (const id of allIds) {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    }

    return () => observer.disconnect()
  }, [functions])

  // 目录导航项组件
  const NavItem = ({ id, label, mono = false }: { id: string; label: string; mono?: boolean }) => (
    <li>
      <a
        href={`#${id}`}
        onClick={(e) => {
          e.preventDefault()
          document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
        }}
        className={`block rounded px-2 py-1.5 text-sm transition-colors ${
          mono ? 'font-mono' : ''
        } ${
          activeId === id
            ? 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
            : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200'
        }`}
      >
        {label}
      </a>
    </li>
  )

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1000px] px-6 py-8">
        {/* 页头 */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">
              模板语法手册
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Jinja2（Nunjucks）模板语法参考，示例基于 GitLab 18.10 Webhook 数据
            </p>
          </div>
          <NavBar currentPath="/debug/syntax" />
        </div>

        {/* 双栏布局 */}
        <div className="flex gap-8">
          {/* 左侧目录 */}
          <nav className="hidden w-48 shrink-0 md:block">
            <div className="sticky top-8">
              {/* 常见语法分组 */}
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                常见语法
              </h2>
              <ul className="space-y-1">
                {SYNTAX_ITEMS.map((item) => (
                  <NavItem key={item.id} id={item.id} label={item.title} />
                ))}
              </ul>

              {/* 内置函数分组 */}
              <h2 className="mb-3 mt-6 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                内置函数
              </h2>
              <ul className="space-y-1">
                {functions.map((fn) => (
                  <NavItem key={fn.name} id={fn.name} label={fn.name} mono />
                ))}
              </ul>
            </div>
          </nav>

          {/* 右侧内容 */}
          <main className="min-w-0 flex-1 space-y-8">
            {/* ═══ 常见语法板块 ═══ */}
            {SYNTAX_ITEMS.map((item) => (
              <section
                key={item.id}
                id={item.id}
                className="scroll-mt-8 rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <h3 className="mb-2 text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                  {item.title}
                </h3>
                <p className="mb-4 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {item.description}
                </p>
                <div className="space-y-3">
                  {item.examples.map((ex, i) => (
                    <div
                      key={i}
                      className="rounded bg-zinc-50 px-3 py-2 dark:bg-zinc-800"
                    >
                      {ex.title && (
                        <p className="mb-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          {ex.title}
                        </p>
                      )}
                      <pre className="font-mono text-sm leading-relaxed text-zinc-700 whitespace-pre-wrap dark:text-zinc-300">
                        {ex.code}
                      </pre>
                      {ex.output && (
                        <div className="mt-1 font-mono text-sm text-emerald-600 dark:text-emerald-400">
                          → {ex.output}
                        </div>
                      )}
                      {ex.note && (
                        <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
                          {ex.note}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ))}

            {/* ═══ 内置函数板块 ═══ */}
            {functions.map((fn) => (
              <section
                key={fn.name}
                id={fn.name}
                className="scroll-mt-8 rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
              >
                {/* 函数签名 */}
                <h3 className="mb-2 font-mono text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                  {fn.name}
                  <span className="ml-1 text-zinc-400 dark:text-zinc-500">( )</span>
                </h3>

                {/* 函数签名完整版 */}
                <div className="mb-4 rounded bg-zinc-50 px-3 py-2 font-mono text-sm text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                  {buildSignature(fn)}
                </div>

                {/* 描述 */}
                <p className="mb-4 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {fn.description}
                </p>

                {/* 参数表格 */}
                {fn.params.length > 0 && (
                  <div className="mb-4">
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      参数
                    </h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-zinc-200 dark:border-zinc-700">
                            <th className="pb-2 pr-4 font-medium text-zinc-500 dark:text-zinc-400">
                              名称
                            </th>
                            <th className="pb-2 pr-4 font-medium text-zinc-500 dark:text-zinc-400">
                              类型
                            </th>
                            <th className="pb-2 pr-4 font-medium text-zinc-500 dark:text-zinc-400">
                              说明
                            </th>
                            <th className="pb-2 font-medium text-zinc-500 dark:text-zinc-400">
                              默认值
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {fn.params.map((p) => (
                            <tr
                              key={p.name}
                              className="border-b border-zinc-100 dark:border-zinc-800"
                            >
                              <td className="py-2 pr-4 font-mono text-zinc-800 dark:text-zinc-200">
                                {p.name}
                                {p.optional && (
                                  <span className="ml-1 text-xs text-zinc-400">
                                    ?
                                  </span>
                                )}
                              </td>
                              <td className="py-2 pr-4 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                                {p.type}
                              </td>
                              <td className="py-2 pr-4 text-zinc-600 dark:text-zinc-400">
                                {p.description}
                              </td>
                              <td className="py-2 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                                {p.default ?? '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 返回值 */}
                <div className="mb-4">
                  <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    返回值
                  </h4>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    {fn.returns}
                  </p>
                </div>

                {/* 示例 */}
                {fn.examples.length > 0 && (
                  <div>
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      示例
                    </h4>
                    <div className="space-y-2">
                      {fn.examples.map((ex, i) => (
                        <div
                          key={i}
                          className="rounded bg-zinc-50 px-3 py-2 dark:bg-zinc-800"
                        >
                          <div className="font-mono text-sm text-zinc-700 dark:text-zinc-300">
                            {'>>> '}{ex.code}
                          </div>
                          <div className="font-mono text-sm text-emerald-600 dark:text-emerald-400">
                            {ex.output || <span className="text-zinc-400">(empty string)</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            ))}

            {functions.length === 0 && (
              <div className="py-12 text-center text-sm text-zinc-400">
                加载内置函数中...
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  )
}
