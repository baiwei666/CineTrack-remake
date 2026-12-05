import React, { useState, useEffect, useRef } from 'react';
import { X, FileJson, Download, Upload, Globe, Cpu, Folder, Database, Trash2 } from 'lucide-react';
import { AppSettings, MovieRecord, BackupData } from '../types';
import { useTheme } from '../context/ThemeContext';
import { native } from '../lib/bridge';

interface SettingsModalProps {
    onClose: () => void;
    onSave: (settings: AppSettings) => void;
    onForceSave?: () => void;
    initialSettings: AppSettings;
    movies: MovieRecord[];
    setMovies: React.Dispatch<React.SetStateAction<MovieRecord[]>>;
}

const SettingsModal: React.FC<SettingsModalProps> = ({ onClose, onSave, onForceSave, initialSettings, movies, setMovies }) => {
    const [localSettings, setLocalSettings] = useState(initialSettings);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [storagePath, setStoragePath] = useState<string>('读取中…');
    const { theme, setTheme } = useTheme();

    useEffect(() => {
        if (!native.isAvailable()) {
            setStoragePath('浏览器预览模式（无本地数据目录）');
            return;
        }
        native
            .getPathConfig()
            .then((config) => setStoragePath(config.dataPath || config.defaultPath))
            .catch((err) => {
                console.error('getPathConfig failed:', err);
                setStoragePath(`读取失败: ${err}`);
            });
    }, []);

    const handleChangeLocation = async () => {
        if (!native.isAvailable()) return;
        const newPath = await native.selectFolder();
        if (!newPath) return;

        const confirmed = confirm(
            `确定要将数据存储位置更改为:\n${newPath}\n\n这将在新位置创建 data.json（旧数据不会自动迁移，请先导出备份再导入）。`
        );
        if (!confirmed) return;

        try {
            await native.setDataPath(newPath);
            setStoragePath(newPath);
            alert('存储位置已更新。请重启应用以确保所有组件使用新路径加载。');
        } catch (e) {
            alert(`切换存储位置失败: ${e}`);
        }
    };

    useEffect(() => {
        setLocalSettings((prev: any) => ({
            tmdbApiKey: '',
            aiProvider: 'Mock',
            aiApiKey: '',
            aiModel: 'gpt-3.5-turbo',
            ...prev,
        }));
    }, []);

    const buildBackup = (): BackupData => ({
        version: 1,
        timestamp: new Date().toISOString(),
        movies,
        settings: localSettings,
        theme,
    });

    const handleExport = async () => {
        const backupData = buildBackup();

        if (native.isAvailable()) {
            try {
                const saved = await native.saveBackup(backupData);
                if (saved) alert(`备份已导出到:\n${saved}`);
                return;
            } catch (e) {
                console.error('原生导出失败，回退浏览器下载:', e);
            }
        }

        const dataStr = JSON.stringify(backupData, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `cinetrack_full_backup_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const applyImported = (rawData: any) => {
        if (Array.isArray(rawData)) {
            if (confirm(`检测到旧版备份文件 (仅包含影片数据)。\n确认导入 ${rawData.length} 条数据吗?`)) {
                setMovies((prev: any[]) => {
                    const ids = new Set(prev.map((p) => p.id));
                    return [...rawData.filter((p: any) => !ids.has(p.id)), ...prev];
                });
                alert('影片数据导入成功！');
                onClose();
            }
            return;
        }

        if (rawData?.version && rawData?.movies) {
            const backup = rawData as BackupData;
            const msg = `检测到全量备份文件 (v${backup.version})。\n\n包含:\n- ${backup.movies.length} 条影片记录\n- 完整应用设置\n- 主题配置 (${backup.theme})\n\n是否恢复？(这将覆盖当前设置)`;
            if (confirm(msg)) {
                setMovies((prev: any[]) => {
                    const ids = new Set(prev.map((p) => p.id));
                    return [...backup.movies.filter((p: any) => !ids.has(p.id)), ...prev];
                });
                setLocalSettings(backup.settings);
                onSave(backup.settings);
                if (backup.theme) setTheme(backup.theme);
                alert('全量恢复成功！');
                onClose();
            }
            return;
        }

        alert('无效的备份文件格式');
    };

    const handleImportClick = async () => {
        if (!native.isAvailable()) {
            fileInputRef.current?.click();
            return;
        }
        try {
            const rawData = await native.loadBackup();
            if (rawData) applyImported(rawData);
        } catch (e) {
            alert(`读取备份失败: ${e}`);
        }
    };

    const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                applyImported(JSON.parse(ev.target?.result as string));
            } catch (err) {
                console.error(err);
                alert('解析文件失败');
            }
        };
        reader.readAsText(file);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    return (
        <div className="modal-backdrop">
            <div className="modal-shell max-w-lg max-h-[90vh] overflow-y-auto">
                <div
                    className="sticky top-0 z-10 px-8 py-6 flex justify-between items-center"
                    style={{ backgroundColor: 'rgba(11,19,34,0.55)', backdropFilter: 'blur(40px)', borderBottom: '1px solid var(--glass-border)' }}
                >
                    <div>
                        <p className="label-caps mb-1.5">Preferences</p>
                        <h2 className="text-subheading text-ink">设置</h2>
                    </div>
                    <button onClick={onClose} className="btn-ghost !p-2" aria-label="关闭">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-8 space-y-7">
                    {/* 存储位置 */}
                    <section>
                        <SectionLabel icon={<Database size={12} />} text="数据存储位置" />
                        <div
                            className="flex items-center gap-3 p-3.5 rounded-2xl"
                            style={{ backgroundColor: 'var(--glass-soft-fill)', border: '1px solid var(--glass-border)' }}
                        >
                            <Folder size={16} style={{ color: 'var(--champagne)' }} className="shrink-0" />
                            <div className="flex-1 truncate text-[12px] font-mono text-ink-soft" title={storagePath}>
                                {storagePath}
                            </div>
                            <button onClick={handleChangeLocation} className="btn-glass !py-1.5 !px-3 !text-[12px] shrink-0">
                                更改
                            </button>
                        </div>
                        <p className="text-[11px] text-dim mt-2 px-1">更改后所有影片数据将保存到此目录。</p>
                    </section>

                    <div className="divider" />

                    {/* 备份 */}
                    <section>
                        <SectionLabel icon={<FileJson size={12} />} text="数据备份" accent />
                        <div className="flex gap-2">
                            <button onClick={handleExport} className="btn-glass flex-1 !py-2.5">
                                <Download size={14} /> 导出
                            </button>
                            <button onClick={handleImportClick} className="btn-glass flex-1 !py-2.5">
                                <Upload size={14} /> 导入
                            </button>
                            <input type="file" ref={fileInputRef} onChange={handleFileInput} className="hidden" accept=".json" />
                        </div>
                        <button
                            onClick={() => {
                                if (confirm('警告：这就将删除所有的观影数据和设置，且无法恢复！\n\n请再次确认是否清空所有数据？')) {
                                    if (onForceSave) onForceSave();
                                }
                            }}
                            className="w-full mt-2.5 py-2.5 rounded-2xl text-[13px] font-medium flex items-center justify-center gap-2 transition-all duration-500 ease-glass hover:-translate-y-0.5"
                            style={{
                                backgroundColor: 'rgba(224,122,122,0.1)',
                                border: '1px solid rgba(224,122,122,0.28)',
                                color: '#e08c8c',
                            }}
                        >
                            <Trash2 size={14} /> 一键清除所有数据（慎用）
                        </button>
                    </section>

                    <div className="divider" />

                    {/* TMDB */}
                    <section>
                        <SectionLabel icon={<Globe size={12} />} text="TMDB API" accent />
                        <input
                            type="password"
                            value={localSettings.tmdbApiKey || ''}
                            onChange={e => setLocalSettings({ ...localSettings, tmdbApiKey: e.target.value })}
                            placeholder="API Read Access Token"
                            className="input"
                        />
                    </section>

                    {/* AI */}
                    <section>
                        <SectionLabel icon={<Cpu size={12} />} text="AI 配置" accent />
                        <select
                            value={localSettings.aiProvider || 'Mock'}
                            onChange={e => setLocalSettings({ ...localSettings, aiProvider: e.target.value as any })}
                            className="input mb-2.5"
                        >
                            <option value="Mock">Mock</option>
                            <option value="OpenAI">OpenAI</option>
                            <option value="Gemini">Gemini</option>
                            <option value="DeepSeek">DeepSeek</option>
                        </select>
                        {localSettings.aiProvider !== 'Mock' && (
                            <div className="space-y-2.5">
                                <input
                                    type="password"
                                    value={localSettings.aiApiKey || ''}
                                    onChange={e => setLocalSettings({ ...localSettings, aiApiKey: e.target.value })}
                                    placeholder="API Key"
                                    className="input"
                                />
                                <input
                                    type="text"
                                    value={localSettings.aiModel || ''}
                                    onChange={e => setLocalSettings({ ...localSettings, aiModel: e.target.value })}
                                    placeholder="Model Name"
                                    className="input"
                                />
                            </div>
                        )}
                    </section>
                </div>

                <div
                    className="sticky bottom-0 px-8 py-5 flex justify-end gap-2"
                    style={{ backgroundColor: 'rgba(11,19,34,0.55)', backdropFilter: 'blur(40px)', borderTop: '1px solid var(--glass-border)' }}
                >
                    <button onClick={onClose} className="btn-ghost !px-5">取消</button>
                    <button onClick={() => onSave(localSettings)} className="cta !py-2.5 !px-6 !text-[14px]">保存</button>
                </div>
            </div>
        </div>
    );
};

function SectionLabel({ icon, text, accent }: { icon: React.ReactNode; text: string; accent?: boolean }) {
    return (
        <h3
            className="label-caps flex items-center gap-2 mb-3"
            style={accent ? { color: 'var(--champagne)' } : undefined}
        >
            {icon} {text}
        </h3>
    );
}

export default SettingsModal;
