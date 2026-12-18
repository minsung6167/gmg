import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import './FilterBar.css'

const COMPANION_OPTIONS = [
    { value: '', label: '전체' },
    { value: '어린이', label: '어린이' },
    { value: '부모님', label: '부모님' },
    { value: '친구', label: '친구' },
    { value: '애인', label: '애인' },
]
const THEME_OPTIONS = [
    { value: '', label: '전체' },
    { value: '자연관광', label: '자연관광' },
    { value: '역사관광', label: '역사관광' },
    { value: '레저스포츠', label: '레저스포츠' },
    { value: '체험관광', label: '체험관광' },
    { value: '문화관광', label: '문화관광' },
]
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

function pad(value) {
    return String(value).padStart(2, '0')
}

function toDateKey(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function parseDateKey(value) {
    if (!value) {
        return null
    }
    const [year, month, day] = value.split('-').map(Number)
    if (!year || !month || !day) {
        return null
    }
    return new Date(year, month - 1, day)
}

function formatDateLabel(value) {
    const date = parseDateKey(value)
    if (!date) {
        return '날짜 선택'
    }
    return `${date.getMonth() + 1}월 ${date.getDate()}일`
}

function startOfMonth(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1)
}

function buildMonthCells(viewDate) {
    const first = startOfMonth(viewDate)
    const start = new Date(first)
    start.setDate(1 - first.getDay())
    return Array.from({ length: 42 }, (_, index) => {
        const date = new Date(start)
        date.setDate(start.getDate() + index)
        return date
    })
}

function DateCalendar({ value, minDate, onSelect }) {
    const selected = parseDateKey(value)
    const min = parseDateKey(minDate)
    const [viewDate, setViewDate] = useState(selected || new Date())
    const cells = useMemo(() => buildMonthCells(viewDate), [viewDate])
    const todayKey = toDateKey(new Date())

    return (
        <div className="start-filter-calendar">
            <div className="start-filter-calendar-head">
                <button
                    type="button"
                    aria-label="이전 달"
                    onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))}
                >
                    ‹
                </button>
                <strong>{viewDate.getFullYear()}년 {viewDate.getMonth() + 1}월</strong>
                <button
                    type="button"
                    aria-label="다음 달"
                    onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))}
                >
                    ›
                </button>
            </div>
            <div className="start-filter-calendar-week">
                {WEEKDAYS.map((day) => (
                    <span key={day}>{day}</span>
                ))}
            </div>
            <div className="start-filter-calendar-grid">
                {cells.map((date) => {
                    const key = toDateKey(date)
                    const outside = date.getMonth() !== viewDate.getMonth()
                    const disabled = min ? date < min : false
                    const selectedDay = value === key
                    return (
                        <button
                            key={key}
                            type="button"
                            disabled={disabled}
                            className={[
                                outside ? 'is-outside' : '',
                                selectedDay ? 'is-selected' : '',
                                key === todayKey ? 'is-today' : '',
                            ].filter(Boolean).join(' ')}
                            onClick={() => onSelect(key)}
                        >
                            {date.getDate()}
                        </button>
                    )
                })}
            </div>
        </div>
    )
}

function ChoiceMenu({ options, value, onSelect }) {
    return (
        <div className="start-filter-menu" role="listbox">
            {options.map((option) => (
                <button
                    key={option.value || 'all'}
                    type="button"
                    role="option"
                    aria-selected={value === option.value}
                    className={value === option.value ? 'is-selected' : ''}
                    onClick={() => onSelect(option.value)}
                >
                    {option.label}
                </button>
            ))}
        </div>
    )
}

function FilterPopup({ title, onClose, children }) {
    return createPortal(
        <div
            className="start-filter-overlay"
            onPointerDown={onClose}
        >
            <div
                className="start-filter-popup"
                role="dialog"
                aria-modal="true"
                aria-label={title}
                onPointerDown={(event) => event.stopPropagation()}
            >
                <div className="start-filter-popup-head">
                    <strong>{title}</strong>
                    <button type="button" aria-label="닫기" onClick={onClose}>×</button>
                </div>
                {children}
            </div>
        </div>,
        document.body,
    )
}

function FilterBar({ filters, onChange }) {
    const [open, setOpen] = useState(null)
    const headcount = Number(filters.headcount) || 1
    const companionLabel = COMPANION_OPTIONS.find((opt) => opt.value === filters.companionType)?.label || '전체'
    const themeLabel = THEME_OPTIONS.find((opt) => opt.value === filters.theme)?.label || '전체'

    const changeHeadcount = (next) => {
        onChange('headcount', Math.min(10, Math.max(1, next)))
    }

    const openPopup = (key) => {
        setOpen(key)
    }

    useEffect(() => {
        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                setOpen(null)
            }
        }
        document.addEventListener('keydown', onKeyDown)
        return () => document.removeEventListener('keydown', onKeyDown)
    }, [])

    const pickStartDate = (value) => {
        onChange('startDate', value)
        if (filters.endDate && filters.endDate < value) {
            onChange('endDate', value)
        }
        setOpen('endDate')
    }

    const pickEndDate = (value) => {
        onChange('endDate', value)
        setOpen(null)
    }

    return (
        <div className="start-filter-bar">
            {open === 'startDate' && (
                <FilterPopup title="가는날" onClose={() => setOpen(null)}>
                    <DateCalendar value={filters.startDate} onSelect={pickStartDate} />
                </FilterPopup>
            )}
            {open === 'endDate' && (
                <FilterPopup title="오는날" onClose={() => setOpen(null)}>
                    <DateCalendar
                        value={filters.endDate}
                        minDate={filters.startDate}
                        onSelect={pickEndDate}
                    />
                </FilterPopup>
            )}
            {open === 'headcount' && (
                <FilterPopup title="인원" onClose={() => setOpen(null)}>
                    <div className="start-filter-popup-stepper">
                        <button
                            type="button"
                            aria-label="인원 줄이기"
                            onClick={() => changeHeadcount(headcount - 1)}
                        >
                            −
                        </button>
                        <strong>{headcount}명</strong>
                        <button
                            type="button"
                            aria-label="인원 늘리기"
                            onClick={() => changeHeadcount(headcount + 1)}
                        >
                            +
                        </button>
                    </div>
                    <button
                        type="button"
                        className="start-filter-popup-done"
                        onClick={() => setOpen(null)}
                    >
                        확인
                    </button>
                </FilterPopup>
            )}
            {open === 'companionType' && (
                <FilterPopup title="동반" onClose={() => setOpen(null)}>
                    <ChoiceMenu
                        options={COMPANION_OPTIONS}
                        value={filters.companionType}
                        onSelect={(value) => {
                            onChange('companionType', value)
                            setOpen(null)
                        }}
                    />
                </FilterPopup>
            )}
            {open === 'theme' && (
                <FilterPopup title="테마" onClose={() => setOpen(null)}>
                    <ChoiceMenu
                        options={THEME_OPTIONS}
                        value={filters.theme}
                        onSelect={(value) => {
                            onChange('theme', value)
                            setOpen(null)
                        }}
                    />
                </FilterPopup>
            )}

            <div className="start-filter-board">
                <div className="start-filter-dates">
                    <button
                        type="button"
                        className={`start-filter-btn ${open === 'startDate' ? 'is-open' : ''}`}
                        aria-expanded={open === 'startDate'}
                        onClick={() => openPopup('startDate')}
                    >
                        <span>가는날</span>
                        <strong className="start-filter-value">{formatDateLabel(filters.startDate)}</strong>
                    </button>
                    <button
                        type="button"
                        className={`start-filter-btn ${open === 'endDate' ? 'is-open' : ''}`}
                        aria-expanded={open === 'endDate'}
                        onClick={() => openPopup('endDate')}
                    >
                        <span>오는날</span>
                        <strong className="start-filter-value">{formatDateLabel(filters.endDate)}</strong>
                    </button>
                </div>

                <div className="start-filter-chips">
                    <button
                        type="button"
                        className={`start-filter-btn ${open === 'headcount' ? 'is-open' : ''}`}
                        aria-expanded={open === 'headcount'}
                        onClick={() => openPopup('headcount')}
                    >
                        <span>인원</span>
                        <strong className="start-filter-value">{headcount}명</strong>
                    </button>
                    <button
                        type="button"
                        className={`start-filter-btn ${open === 'companionType' ? 'is-open' : ''}`}
                        aria-expanded={open === 'companionType'}
                        onClick={() => openPopup('companionType')}
                    >
                        <span>동반</span>
                        <strong className="start-filter-value">{companionLabel}</strong>
                    </button>
                    <button
                        type="button"
                        className={`start-filter-btn ${open === 'theme' ? 'is-open' : ''}`}
                        aria-expanded={open === 'theme'}
                        onClick={() => openPopup('theme')}
                    >
                        <span>테마</span>
                        <strong className="start-filter-value">{themeLabel}</strong>
                    </button>
                </div>

                <div className="start-filter-mode" role="group" aria-label="이동수단">
                    <button
                        type="button"
                        className={!filters.hasCar ? 'is-on' : ''}
                        aria-pressed={!filters.hasCar}
                        onClick={() => onChange('hasCar', false)}
                    >
                        대중교통
                    </button>
                    <button
                        type="button"
                        className={filters.hasCar ? 'is-on' : ''}
                        aria-pressed={filters.hasCar}
                        onClick={() => onChange('hasCar', true)}
                    >
                        자차
                    </button>
                </div>
            </div>
        </div>
    )
}

export default FilterBar
