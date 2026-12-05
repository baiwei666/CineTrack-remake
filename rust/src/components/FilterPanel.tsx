import React from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { FilterRule, FilterOperator, MovieRecord } from '../types';
import { generateId } from '../utils';

interface FilterPanelProps {
    rules: FilterRule[];
    onChange: (rules: FilterRule[]) => void;
    onClose: () => void;
    onSaveView: () => void;
}

const FIELDS: { label: string; value: keyof MovieRecord }[] = [
    { label: '标题', value: 'title' },
    { label: '年份', value: 'year' },
    { label: '评分', value: 'rating' },
    { label: '时长', value: 'duration' },
    { label: '观看日期', value: 'watchDate' },
    { label: '类型', value: 'type' },
    { label: '标签', value: 'tags' },
    { label: '导演', value: 'director' },
    { label: '演员', value: 'actors' },
];

const OPERATORS: { label: string; value: FilterOperator }[] = [
    { label: '包含', value: 'contains' },
    { label: '等于', value: 'equals' },
    { label: '大于', value: 'gt' },
    { label: '小于', value: 'lt' },
];

export default function FilterPanel({ rules, onChange, onClose, onSaveView }: FilterPanelProps) {

    const addRule = () => {
        onChange([...rules, { id: generateId(), field: 'title', operator: 'contains', value: '' }]);
    };

    const removeRule = (id: string) => {
        onChange(rules.filter(r => r.id !== id));
    };

    const updateRule = (id: string, updates: Partial<FilterRule>) => {
        onChange(rules.map(r => r.id === id ? { ...r, ...updates } : r));
    };

    return (
        <div className="glass p-6 mb-6 animate-in slide-in-from-top-2 fade-in duration-500">
            <div className="flex justify-between items-center mb-5">
                <div>
                    <p className="label-caps mb-1">Filters</p>
                    <h3 className="text-[14px] font-medium text-ink">高级筛选构建器</h3>
                </div>
                <div className="flex items-center gap-2">
                    <button onClick={onSaveView} className="btn-glass !py-2 !text-[12px]">保存为视图</button>
                    <button onClick={onClose} className="btn-ghost !p-2" aria-label="关闭">
                        <X size={17} />
                    </button>
                </div>
            </div>

            <div className="space-y-2.5">
                {rules.map(rule => (
                    <div key={rule.id} className="flex gap-2 items-center">
                        <select
                            value={rule.field}
                            onChange={e => updateRule(rule.id, { field: e.target.value as any })}
                            className="input !w-28 !py-2 !px-3 !text-[13px]"
                        >
                            {FIELDS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                        </select>

                        <select
                            value={rule.operator}
                            onChange={e => updateRule(rule.id, { operator: e.target.value as any })}
                            className="input !w-24 !py-2 !px-3 !text-[13px]"
                        >
                            {OPERATORS.map(op => <option key={op.value} value={op.value}>{op.label}</option>)}
                        </select>

                        <input
                            type={rule.field === 'year' || rule.field === 'rating' || rule.field === 'duration' ? 'number' : 'text'}
                            value={rule.value}
                            onChange={e => updateRule(rule.id, { value: e.target.value })}
                            placeholder="筛选值…"
                            className="input flex-1 !py-2 !text-[13px] min-w-0"
                        />

                        <button
                            onClick={() => removeRule(rule.id)}
                            className="btn-ghost !p-2 hover:!text-[#e07a7a]"
                            aria-label="删除条件"
                        >
                            <Trash2 size={15} />
                        </button>
                    </div>
                ))}

                {rules.length === 0 && (
                    <div className="text-[13px] text-dim text-center py-3">暂无筛选规则，点击下方按钮添加</div>
                )}

                <button onClick={addRule} className="btn-ghost !px-0 text-[13px] text-accent hover:!bg-transparent">
                    <Plus size={15} /> 添加条件
                </button>
            </div>
        </div>
    );
}
