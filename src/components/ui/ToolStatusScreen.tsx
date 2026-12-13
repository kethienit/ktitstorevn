import { ArrowLeft, Clock, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ResolvedTool } from '../../lib/remoteConfig';
import { SeoHead } from './SeoHead';

interface Props {
  tool: ResolvedTool;
}

export function ToolStatusScreen({ tool }: Props) {
  const isMaintenance = tool.status === 'maintenance';
  const Icon = tool.icon;

  return (
    <div className="mx-auto max-w-xl py-10">
      <SeoHead title={tool.title} description={tool.description} />

      <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
          {isMaintenance ? <Wrench className="h-8 w-8" /> : <Clock className="h-8 w-8" />}
        </div>

        <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
          <Icon className="h-3.5 w-3.5" />
          {isMaintenance ? 'Đang bảo trì nâng cấp' : 'Sắp ra mắt'}
        </div>

        <h1 className="mt-4 text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
          {tool.title}
        </h1>

        <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {tool.notice ||
            (isMaintenance
              ? 'Công cụ này đang được đội ngũ KTIT Store tạm ngưng để nâng cấp và cập nhật dữ liệu. Vui lòng quay lại sau ít phút nhé!'
              : 'Công cụ này đang trong quá trình hoàn thiện và sẽ sớm ra mắt trên KTIT Store.')}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay về Kho công cụ
          </Link>
        </div>
      </div>
    </div>
  );
}
