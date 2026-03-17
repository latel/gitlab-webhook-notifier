'use client'

import { useState, useEffect, useCallback } from 'react'
import { NavBar } from '@/components/nav-bar'

interface SampleInfo {
  file: string
  label: string
  templateKey?: string
}

interface SamplesIndex {
  versions: string[]
  supportedVersions: string[]
  samples: Record<string, SampleInfo[]>
}

export default function DebugPage() {
  // 示例数据索引
  const [index, setIndex] = useState<SamplesIndex | null>(null)

  // 选中状态
  const [version, setVersion] = useState<string>('')
  const [selectedSample, setSelectedSample] = useState<string>('')
  const [engine, setEngine] = useState<'j2' | 'js'>('j2')

  // 编辑区
  const [webhookData, setWebhookData] = useState<string>('{}')
  const [template, setTemplate] = useState<string>(
    '{{ object_kind }} {{ action_or_status }} by {{ user.name }}',
  )

  // 渲染结果
  const [result, setResult] = useState<string>('')
  const [error, setError] = useState<string>('')

  // 加载索引
  useEffect(() => {
    fetch('/api/debug/samples')
      .then((r) => r.json())
      .then((data: SamplesIndex) => {
        setIndex(data)
        // 默认选中第一个版本和第一个示例
        if (data.versions.length > 0) {
          const firstVersion = data.versions[0]
          setVersion(firstVersion)
          const firstSamples = data.samples[firstVersion] || []
          if (firstSamples.length > 0) {
            setSelectedSample(firstSamples[0].file)
          }
        }
      })
      .catch(() => {})
  }, [])

  // 加载示例模板
  const loadTemplate = useCallback(
    async (templateKey: string, eng: 'j2' | 'js') => {
      try {
        const res = await fetch(
          `/api/debug/samples?template=${templateKey}&engine=${eng}`,
        )
        if (res.ok) {
          const text = await res.text()
          setTemplate(text)
        }
      } catch {
        // 加载失败时不修改模板
      }
    },
    [],
  )

  // 获取当前选中 sample 的 templateKey
  const getSelectedTemplateKey = useCallback((): string | undefined => {
    if (!index || !version || !selectedSample) return undefined
    const samples = index.samples[version] || []
    const sample = samples.find((s) => s.file === selectedSample)
    return sample?.templateKey
  }, [index, version, selectedSample])

  // 加载示例数据
  const loadSample = useCallback(
    async (file: string) => {
      if (!version || !file) return
      try {
        const res = await fetch(
          `/api/debug/samples?version=${version}&file=${file}`,
        )
        const data = await res.json()
        setWebhookData(JSON.stringify(data, null, 2))
      } catch {
        setWebhookData('{}')
      }
    },
    [version],
  )

  // 选择示例时加载 JSON 数据 + 示例模板
  useEffect(() => {
    if (selectedSample) {
      loadSample(selectedSample)
      // 加载对应的示例模板
      const templateKey = getSelectedTemplateKey()
      if (templateKey) {
        loadTemplate(templateKey, engine)
      }
    }
  }, [selectedSample, loadSample, getSelectedTemplateKey, loadTemplate, engine])

  // 渲染模板
  const handleRender = async () => {
    setError('')
    setResult('')

    try {
      const parsed = JSON.parse(webhookData)
      const res = await fetch('/api/debug/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          template,
          webhookData: parsed,
          engine,
          gitlabVersion: version || undefined,
        }),
      })

      const data = await res.json()
      if (data.error) {
        setError(data.error)
      } else {
        setResult(data.result)
      }
    } catch (err) {
      setError(String(err))
    }
  }

  // 获取当前版本的示例列表
  const currentSamples =
    index && version ? index.samples[version] || [] : []

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto flex w-full max-w-[1000px] flex-none flex-col px-6 pt-8">
        {/* 页头 */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">
              模板调试器
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              使用 Webhook 示例数据测试通知模板
            </p>
          </div>
          <NavBar currentPath="/debug" />
        </div>

        {/* 控制栏 */}
        <div className="mb-4 flex flex-wrap items-end gap-4">
          {/* 版本选择 */}
          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              GitLab 版本
            </label>
            <select
              value={version}
              onChange={(e) => {
                setVersion(e.target.value)
                setSelectedSample('')
              }}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              {index?.supportedVersions.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          {/* 示例选择 */}
          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Webhook 示例
            </label>
            <select
              value={selectedSample}
              onChange={(e) => setSelectedSample(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              <option value="">选择示例...</option>
              {currentSamples.map((s) => (
                <option key={s.file} value={s.file}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          {/* 引擎选择 */}
          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              模板引擎
            </label>
            <select
              value={engine}
              onChange={(e) => {
                const newEngine = e.target.value as 'j2' | 'js'
                setEngine(newEngine)
                // 切换引擎时加载对应模板
                const templateKey = getSelectedTemplateKey()
                if (templateKey) {
                  loadTemplate(templateKey, newEngine)
                }
              }}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              <option value="j2">Jinja2 (Nunjucks)</option>
              <option value="js">JavaScript</option>
            </select>
          </div>

          {/* 渲染按钮 */}
          <button
            onClick={handleRender}
            className="rounded-lg bg-blue-600 px-6 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
          >
            渲染
          </button>
        </div>
      </div>

      {/* 主区域：双栏布局，占据剩余视口高度的 80% */}
      <div className="mx-auto w-full max-w-[1000px] flex-1 px-6 pb-6">
        <div className="grid h-[80%] grid-cols-1 gap-6 lg:grid-cols-2">
          {/* 左：Webhook 数据 */}
          <div className="flex flex-col">
            <div className="mb-2 flex items-center justify-between">
              <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Webhook 数据 (JSON)
              </label>
            </div>
            <textarea
              value={webhookData}
              onChange={(e) => setWebhookData(e.target.value)}
              className="custom-scrollbar w-full flex-1 resize-none rounded-lg border border-zinc-300 bg-white p-3 font-mono text-xs leading-relaxed transition-colors focus:border-zinc-400 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-500"
              spellCheck={false}
            />
          </div>

          {/* 右：模板 + 结果 */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-[3] flex-col">
              <label className="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                模板{engine === 'j2' ? ' (Jinja2)' : ' (JavaScript)'}
              </label>
              <textarea
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
                className="custom-scrollbar w-full flex-1 resize-none rounded-lg border border-zinc-300 bg-white p-3 font-mono text-xs leading-relaxed transition-colors focus:border-zinc-400 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-500"
                spellCheck={false}
                placeholder={
                  engine === 'j2'
                    ? '{{ object_kind }} {{ action_or_status }}'
                    : 'return `${object_kind} ${action_or_status}`'
                }
              />
            </div>

            {/* 渲染结果 */}
            <div className="flex min-h-0 flex-[2] flex-col">
              <label className="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                渲染结果
              </label>
              <div className="custom-scrollbar flex-1 overflow-y-auto rounded-lg border border-zinc-300 bg-white p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">
                {result || (
                  <span className="text-zinc-400">点击"渲染"查看结果</span>
                )}
              </div>
            </div>

            {/* 错误 */}
            {error && (
              <div className="flex-none rounded-lg border border-red-300 bg-red-50 p-3 dark:border-red-900 dark:bg-red-950">
                <p className="text-xs font-medium text-red-700 dark:text-red-300">
                  错误
                </p>
                <p className="mt-1 font-mono text-xs text-red-600 whitespace-pre-wrap dark:text-red-400">
                  {error}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
