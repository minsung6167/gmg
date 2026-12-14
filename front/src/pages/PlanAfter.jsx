import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import FilterSummary from '../components/FilterSummary'
import './PlanAfter.css'
import { fetchPlan, fetchPlanItems, updateStay, updateDayStart, swapDays, reorderDay } from '../api/Plan'

function itemName(item) {
    if (item.itemType === 'LUNCH') {
        return '점심식사'
    }
    if (item.itemType === 'DINNER') {
        return '저녁식사'
    }
    if (item.itemType === 'FREE') {
        return '자유시간'
    }
    return item.placeName
}

function travelSteps(item) {
    if (item.travelDetail == null || item.travelDetail === '') {
        return []
    }
    try {
        return JSON.parse(item.travelDetail)
    } catch (error) {
        return []
    }
}

function rowBox(row) {
    const rect = row.getBoundingClientRect()
    let shift = 0
    const transform = window.getComputedStyle(row).transform
    if (transform !== 'none') {
        shift = new DOMMatrix(transform).m42
    }
    return {
        top: rect.top - shift,
        height: rect.height,
    }
}

function indexUnderPointer(clientY, rows, fromIndex) {
    for (let i = 0; i < fromIndex; i++) {
        const box = rowBox(rows[i])
        if (clientY < box.top + box.height / 2) {
            return i
        }
    }
    for (let i = rows.length - 1; i > fromIndex; i--) {
        const box = rowBox(rows[i])
        if (clientY > box.top + box.height / 2) {
            return i
        }
    }
    return fromIndex
}

function moveItemInDay(allItems, dayNumber, itemId, targetIndex) {
    const dayItems = []
    for (let i = 0; i < allItems.length; i++) {
        if (allItems[i].dayNumber === dayNumber) {
            dayItems.push(allItems[i])
        }
    }
    let fromIndex = -1
    for (let i = 0; i < dayItems.length; i++) {
        if (dayItems[i].id === itemId) {
            fromIndex = i
        }
    }
    if (fromIndex === -1 || fromIndex === targetIndex) {
        return allItems
    }
    const nextDay = dayItems.slice()
    const moved = nextDay.splice(fromIndex, 1)[0]
    nextDay.splice(targetIndex, 0, moved)
    const next = []
    let placed = false
    for (let i = 0; i < allItems.length; i++) {
        if (allItems[i].dayNumber === dayNumber) {
            if (placed === false) {
                for (let j = 0; j < nextDay.length; j++) {
                    next.push(nextDay[j])
                }
                placed = true
            }
        } else {
            next.push(allItems[i])
        }
    }
    return next
}

function placeHeldRow(row, drag) {
    const box = rowBox(row)
    row.style.transform = 'translateY(' + (drag.clientY - drag.offsetY - box.top) + 'px)'
}

function scrollWhileDragging(clientY) {
    const area = document.querySelector('.plan-after .schedule-area')
    if (area == null) {
        return
    }
    const box = area.getBoundingClientRect()
    const edge = 64
    if (clientY > box.bottom - edge) {
        const distance = clientY - (box.bottom - edge)
        area.scrollTop = area.scrollTop + Math.max(10, distance / 2)
    } else if (clientY < box.top + edge) {
        const distance = box.top + edge - clientY
        area.scrollTop = area.scrollTop - Math.max(10, distance / 2)
    }
}
function PlanAfter() {
    const { planId } = useParams()
    const navigate = useNavigate()
    const [plan, setPlan] = useState(null)
    const [items, setItems] = useState([])
    const itemsRef = useRef(items)
    itemsRef.current = items
    const [selectedDay, setSelectedDay] = useState(1)
    const [loading, setLoading] = useState(true)
    const dragRef = useRef(null)
    const [heldDayStart, setHeldDayStart] = useState(null)
    const [transitItem, setTransitItem] = useState(null)

    useEffect(() => {
        fetchPlan(planId).then(setPlan)
        fetchPlanItems(planId)
            .then(setItems)
            .finally(() => setLoading(false))
    }, [planId])
    //총 일수 구하는 함수
    let maxDay = 0
    for (let i = 0; i < items.length; i++) {
        if (items[i].dayNumber > maxDay) {
            maxDay = items[i].dayNumber
        }
    }
    //각 일차를 배열에 담는 함수
    let days = []
    for (let day = 1; day <= maxDay; day++) {
        days.push(day)
    }

    const shownItems = selectedDay === 0
        ? items
        : items.filter((item) => item.dayNumber === selectedDay)

    const placeIds = []
    for (let i = 0; i < shownItems.length; i++) {
        if (shownItems[i].mapx != null && shownItems[i].mapy != null) {
            placeIds.push(shownItems[i].id)
        }
    }
    placeIds.sort((a, b) => a - b)
    let mapKey = ''
    for (let i = 0; i < placeIds.length; i++) {
        if (i > 0) {
            mapKey = mapKey + ','
        }
        mapKey = mapKey + placeIds[i]
    }

    useEffect(() => {
        if (!window.kakao || !window.kakao.maps) {
            return
        }
        const mapItems = shownItems.filter((item) => item.mapy != null && item.mapx != null)
        if (mapItems.length === 0) {
            return
        }
        const container = document.getElementById('plan-map')
        const map = new window.kakao.maps.Map(container, {
            center: new window.kakao.maps.LatLng(mapItems[0].mapy, mapItems[0].mapx),
            level: 6,
        })
        const bounds = new window.kakao.maps.LatLngBounds()
        for (let i = 0; i < mapItems.length; i++) {
            const position = new window.kakao.maps.LatLng(mapItems[i].mapy, mapItems[i].mapx)
            new window.kakao.maps.Marker({ map, position })
            bounds.extend(position)
        }
        map.setBounds(bounds)
    }, [mapKey])

    useLayoutEffect(() => {
        const drag = dragRef.current
        if (drag == null) {
            return
        }
        const list = document.querySelector('.pa-list')
        if (list == null) {
            return
        }
        const rows = list.children
        for (let i = 0; i < rows.length; i++) {
            if (rows[i].getAttribute('data-id') === String(drag.id)) {
                placeHeldRow(rows[i], drag)
            }
        }
    }, [items])

    if (loading) {
        return <div className="page">일정을 불러오는 중이에요...</div>
    }
    if (plan === null) {
        return <div className="page">계획을 불러올 수 없어요. 로그인 상태를 확인해주세요.</div>
    }

    function reorderAtPointer(drag) {
        const list = document.querySelector('.pa-list')
        if (list == null) {
            return
        }
        const rows = list.children
        let fromIndex = -1
        for (let i = 0; i < rows.length; i++) {
            if (rows[i].getAttribute('data-id') === String(drag.id)) {
                fromIndex = i
            }
        }
        if (fromIndex === -1) {
            return
        }
        placeHeldRow(rows[fromIndex], drag)
        const targetIndex = indexUnderPointer(drag.clientY, rows, fromIndex)
        if (targetIndex === fromIndex) {
            return
        }
        setItems((prev) => {
            const next = moveItemInDay(prev, drag.day, drag.id, targetIndex)
            itemsRef.current = next
            return next
        })
    }

    function onHandlePointerDown(event, item) {
        if (event.button !== 0 || selectedDay === 0) {
            return
        }
        const row = event.currentTarget.closest('.pa-item')
        if (row == null) {
            return
        }
        event.preventDefault()
        const rect = row.getBoundingClientRect()
        const current = itemsRef.current
        const startOrder = []
        let startTime = ''
        for (let i = 0; i < current.length; i++) {
            if (current[i].dayNumber === selectedDay) {
                if (startTime === '') {
                    startTime = current[i].startTime
                }
                startOrder.push(current[i].id)
            }
        }
        const drag = {
            id: item.id,
            day: selectedDay,
            offsetY: event.clientY - rect.top,
            clientY: event.clientY,
            pointerId: event.pointerId,
            startOrder: startOrder,
            snapshot: current.slice(),
            frame: 0,
        }
        function onMove(moveEvent) {
            if (dragRef.current !== drag || moveEvent.pointerId !== drag.pointerId) {
                return
            }
            drag.clientY = moveEvent.clientY
        }
        function onUp(upEvent) {
            if (dragRef.current !== drag || upEvent.pointerId !== drag.pointerId) {
                return
            }
            window.removeEventListener('pointermove', onMove)
            window.removeEventListener('pointerup', onUp)
            window.removeEventListener('pointercancel', onUp)
            cancelAnimationFrame(drag.frame)
            dragRef.current = null
            document.body.style.userSelect = ''
            const list = document.querySelector('.pa-list')
            if (list != null) {
                const rows = list.children
                for (let i = 0; i < rows.length; i++) {
                    if (rows[i].getAttribute('data-id') === String(drag.id)) {
                        rows[i].style.transform = ''
                    }
                }
            }
            const dayIds = []
            const latest = itemsRef.current
            for (let i = 0; i < latest.length; i++) {
                if (latest[i].dayNumber === drag.day) {
                    dayIds.push(latest[i].id)
                }
            }
            let changed = false
            if (drag.startOrder.length !== dayIds.length) {
                changed = true
            } else {
                for (let i = 0; i < dayIds.length; i++) {
                    if (drag.startOrder[i] !== dayIds[i]) {
                        changed = true
                    }
                }
            }
            if (changed === false) {
                setHeldDayStart(null)
                return
            }
            reorderDay(planId, drag.day, dayIds).then((nextItems) => {
                setHeldDayStart(null)
                if (nextItems !== null) {
                    itemsRef.current = nextItems
                    setItems(nextItems)
                } else {
                    itemsRef.current = drag.snapshot
                    setItems(drag.snapshot)
                }
            }).catch(() => {
                setHeldDayStart(null)
                itemsRef.current = drag.snapshot
                setItems(drag.snapshot)
            })
        }
        dragRef.current = drag
        document.body.style.userSelect = 'none'
        setHeldDayStart(startTime)
        window.addEventListener('pointermove', onMove)
        window.addEventListener('pointerup', onUp)
        window.addEventListener('pointercancel', onUp)
        function tick() {
            if (dragRef.current !== drag) {
                return
            }
            scrollWhileDragging(drag.clientY)
            reorderAtPointer(drag)
            drag.frame = requestAnimationFrame(tick)
        }
        drag.frame = requestAnimationFrame(tick)
    }

    return (
        <div className="page">
            <div className="plan-after">
                <div className="header-area">
                    <h1 className="plan-region-name">{plan.regionName}</h1>
                    <FilterSummary filters={plan} />
                </div>

                <div className="map-area">
                    <div id="plan-map" className="pa-map" />
                </div>

                <div className="day-tabs-area">
                    <div className="pa-tabs">
                        <button
                            className={selectedDay === 0 ? 'pa-tab active' : 'pa-tab'}
                            onClick={() => setSelectedDay(0)}
                        >
                            전체
                        </button>
                        {days.map((day) => (
                            selectedDay === day ? (
                                <>
                                    {day > 1 && (
                                        <button
                                            type="button"
                                            className="pa-day-arrow"
                                            title={`${day - 1}일차와 바꾸기`}
                                            onClick={() => {
                                                swapDays(planId, day, day - 1)
                                                    .then((nextItems) => {
                                                        if (nextItems !== null) {
                                                            setItems(nextItems)
                                                        }
                                                    })
                                            }}
                                        >
                                            ‹
                                        </button>
                                    )}
                                    <div key={day} className="pa-tab active">
                                        {day}일차
                                    </div>
                                    {day < maxDay && (
                                        <button
                                            type="button"
                                            className="pa-day-arrow"
                                            title={`${day + 1}일차와 바꾸기`}
                                            onClick={() => {
                                                swapDays(planId, day, day + 1)
                                                    .then((nextItems) => {
                                                        if (nextItems !== null) {
                                                            setItems(nextItems)
                                                        }
                                                    })
                                            }}
                                        >
                                            ›
                                        </button>
                                    )}
                                </>
                            ) : (
                                <button
                                    key={day}
                                    className="pa-tab"
                                    onClick={() => setSelectedDay(day)}
                                >
                                    {day}일차
                                </button>
                            )
                        ))}
                    </div>
                    <div className="pa-toolbar">
                        {selectedDay !== 0 && shownItems.length > 0 && (
                            <label className="pa-stay pa-day-start">
                                시작 시각{' '}
                                <input
                                    type="time"
                                    defaultValue={heldDayStart != null ? heldDayStart : shownItems[0].startTime}
                                    key={selectedDay + '-' + (heldDayStart != null ? heldDayStart : shownItems[0].startTime)}
                                    onBlur={(e) => {
                                        updateDayStart(planId, selectedDay, e.target.value)
                                            .then((nextItems) => {
                                                if (nextItems !== null) {
                                                    setItems(nextItems)
                                                }
                                            })
                                    }}
                                />
                            </label>
                        )}
                        <button
                            className="pa-tab pa-retry"
                            onClick={() => navigate(`/plans/${planId}/plan-before`)}
                        >
                            다시 짜기
                        </button>
                    </div>
                </div>
                <div className="schedule-area">

                    <ul className="pa-list">
                        {shownItems.map((item, index) => (
                            <li key={item.id} data-id={item.id} className="pa-item">
                                <div className="pa-row">
                                    {selectedDay !== 0 && (
                                        <button
                                            type="button"
                                            className="pa-handle"
                                            aria-label="순서 바꾸기"
                                            onPointerDown={(event) => onHandlePointerDown(event, item)}
                                        >
                                            <span /><span /><span /><span /><span /><span />
                                        </button>
                                    )}
                                    <span className="pa-num">{index + 1}</span>
                                    <div className="pa-info">
                                        <p className="pa-time">{item.startTime}</p>
                                        <h3 className="pa-name">{itemName(item)}</h3>
                                        <p className="pa-reason">{item.reason}</p>
                                        {item.warning != null && item.warning !== '' && (
                                            <p className="pa-reason pa-warning">{item.warning}</p>
                                        )}
                                    </div>
                                    <label className="pa-stay">
                                        체류{' '}
                                        <input
                                            type="number"
                                            defaultValue={item.stayMinutes}
                                            onBlur={(e) => {
                                                updateStay(planId, item.id, Number(e.target.value))
                                                    .then((nextItems) => {
                                                        if (nextItems !== null) {
                                                            setItems(nextItems)
                                                        }
                                                    })
                                            }}
                                        />{' '}
                                        분
                                    </label>
                                </div>
                                {item.itemType === 'PLACE' && item.travelMode != null && item.travelMinutes != null && (
                                    <p className="pa-travel">
                                        {item.travelMode === 'WALK' && '다음 장소까지 도보 '}
                                        {item.travelMode === 'TRANSIT' && '다음 장소까지 대중교통 '}
                                        {item.travelMode === 'CAR' && '다음 장소까지 자차 '}
                                        {item.travelMinutes}분
                                        {item.travelMode === 'TRANSIT' && item.travelDetail != null && item.travelDetail !== '' && (
                                            <button
                                                type="button"
                                                className="pa-transit"
                                                onClick={() => setTransitItem(item)}
                                            >
                                                교통
                                            </button>
                                        )}
                                    </p>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
            {transitItem != null && (
                <div className="pa-popup-back" onClick={() => setTransitItem(null)}>
                    <div className="pa-popup" onClick={(event) => event.stopPropagation()}>
                        <div className="pa-popup-head">
                            <h2 className="pa-popup-title">교통편</h2>
                            <button type="button" className="pa-popup-close" onClick={() => setTransitItem(null)}>
                                닫기
                            </button>
                        </div>
                        <ol className="pa-steps">
                            {travelSteps(transitItem).map((step, index) => (
                                <li key={index} className="pa-step">
                                    {step.kind === 'WALK' && (
                                        <p className="pa-step-title">도보 {step.minutes}분</p>
                                    )}
                                    {step.kind === 'BUS' && (
                                        <p className="pa-step-title">
                                            버스 {step.line} · {step.minutes}분
                                        </p>
                                    )}
                                    {step.kind === 'SUBWAY' && (
                                        <p className="pa-step-title">
                                            {step.exit !== '' ? step.exit + '로 들어가 ' : ''}
                                            {step.line} · {step.minutes}분
                                        </p>
                                    )}
                                    {step.kind !== 'WALK' && step.from !== '' && (
                                        <p className="pa-step-text">{step.from} 승차 → {step.to} 하차</p>
                                    )}
                                    {step.text !== '' && (
                                        <p className="pa-step-text">{step.text}</p>
                                    )}
                                </li>
                            ))}
                        </ol>
                    </div>
                </div>
            )}
        </div>
    )
}

export default PlanAfter