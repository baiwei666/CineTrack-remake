import React from 'react';

/**
 * 环境光层。
 *
 * 玻璃拟态的前提是「背后有光可模糊」——纯色背景上的玻璃会退化成灰色块。
 * 这里用三枚大半径径向光斑（月光钢 + 香槟金 + 淡月光）铺在页面最底层，
 * 固定定位并缓慢漂移，让上层玻璃始终能折射到变化的光。
 */
export default function AmbientBackdrop() {
    return (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
            {/* 最深一层底 */}
            <div className="absolute inset-0" style={{ backgroundColor: 'var(--night-deep)' }} />

            {/* 左上方：月光钢冷光 */}
            <div
                className="ambient-orb"
                style={{
                    width: '46vw',
                    height: '46vw',
                    minWidth: 520,
                    minHeight: 520,
                    left: '-10%',
                    top: '-14%',
                    background: 'radial-gradient(circle at center, var(--orb-a) 0%, transparent 68%)',
                    animation: 'orb-drift-a 48s ease-in-out infinite alternate',
                }}
            />

            {/* 右侧中部：香槟金暖光，给玻璃一层暖边 */}
            <div
                className="ambient-orb"
                style={{
                    width: '38vw',
                    height: '38vw',
                    minWidth: 420,
                    minHeight: 420,
                    right: '-8%',
                    top: '18%',
                    background: 'radial-gradient(circle at center, var(--orb-b) 0%, transparent 70%)',
                    animation: 'orb-drift-b 62s ease-in-out infinite alternate',
                }}
            />

            {/* 底部：淡月光，托住内容区 */}
            <div
                className="ambient-orb"
                style={{
                    width: '52vw',
                    height: '32vw',
                    minWidth: 560,
                    minHeight: 360,
                    left: '18%',
                    bottom: '-18%',
                    background: 'radial-gradient(circle at center, var(--orb-c) 0%, transparent 72%)',
                    animation: 'orb-drift-a 74s ease-in-out infinite alternate-reverse',
                }}
            />
        </div>
    );
}
