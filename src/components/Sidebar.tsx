import { Layers, FolderOpen } from 'lucide-react'
import useStore from '../hooks/useStore'
import { cn } from '../lib/utils'

export default function Sidebar() {
  const { knowledgeBases, selectedKb, setSelectedKb, initProgress } = useStore()

  const allKbs = [{ id: 'all', name: '全部知识库' }, ...knowledgeBases]

  if (knowledgeBases.length === 0) {
    return (
      <aside className="w-56 shrink-0 glass flex flex-col border-r border-white/[0.03]">
        <div className="px-4 py-3 border-b border-white/[0.04]">
          <div className="flex items-center gap-2">
            <Layers size={15} className="text-accent-400" />
            <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">知识库</span>
          </div>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center">
          <FolderOpen size={28} className="text-slate-600 mb-3" />
          <p className="text-[11px] text-slate-500 leading-relaxed">
            尚未加载知识库
          </p>
          <p className="text-[10px] text-slate-600 mt-1 leading-relaxed">
            点击顶部
            <span className="text-amber-400 mx-0.5">选择知识库文件夹</span>
            按钮选择文档目录
          </p>
        </div>
      </aside>
    )
  }

  return (
    <aside className="w-56 shrink-0 glass flex flex-col border-r border-white/[0.03]">
      <div className="px-4 py-3 border-b border-white/[0.04]">
        <div className="flex items-center gap-2">
          <Layers size={15} className="text-accent-400" />
          <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">知识库</span>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto py-2 px-2">
        {allKbs.map((kb) => {
          const active = selectedKb === kb.id
          return (
            <button
              key={kb.id}
              onClick={() => !initProgress && setSelectedKb(kb.id)}
              disabled={!!initProgress}
              className={cn(
                'w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-all duration-200 mb-0.5',
                active
                  ? 'bg-accent-500/10 text-accent-400 neon-border'
                  : 'text-slate-300 hover:text-slate-200 hover:bg-white/[0.03]'
              )}
            >
              <div
                className={cn(
                  'w-1.5 h-1.5 rounded-full',
                  active ? 'bg-accent-500 shadow-[0_0_6px_rgba(99,102,241,0.6)]' : 'bg-slate-600'
                )}
              />
              <span className="flex-1 text-left truncate">{kb.name}</span>
              {kb.docs?.length > 0 && (
                <span className="text-[10px] text-slate-500">{kb.docs.length} 文档</span>
              )}
            </button>
          )
        })}
      </nav>
      <div className="px-4 py-3 border-t border-white/[0.04]">
        <div className="text-[10px] text-slate-400">
          共 {knowledgeBases.length} 个部门
        </div>
      </div>
    </aside>
  )
}
