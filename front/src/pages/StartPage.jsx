import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { fetchMe, logout } from '../api/Login'
import { fetchMyPlans } from '../api/Plan'
import { StartNotLogin } from '../data/StartNotLogin'
import { StartLogin } from '../data/StartLogin'
import FilterBar from '../components/FilterBar'
import './StartPage.css'

const REST = {
    px: 50,
    py: 28,
    sx: 0,
    sy: 0,
}

function fitBackground(image) {
    if (!image?.naturalWidth || !image?.naturalHeight) {
        return
    }
    image.style.setProperty('--nw', `${image.naturalWidth}px`)
    image.style.setProperty('--nh', `${image.naturalHeight}px`)
}

function toHeroPlan(picked) {
    return {
        id: picked.id,
        regionName: picked.regionName,
        description: picked.startDate && picked.endDate
            ? `${picked.startDate} ~ ${picked.endDate}`
            : '내가 만든 여행 계획',
        regionImage: picked.regionImage || StartLogin.regionImage,
        isDummy: false,
    }
}

function StartPage() {
    const navigate = useNavigate()
    const stageRef = useRef(null)
    const frameRef = useRef(0)
    const loopingRef = useRef(false)
    const currentRef = useRef({ ...REST })
    const targetRef = useRef({ ...REST })
    const [user, setUser] = useState(null)
    const [plans, setPlans] = useState([])
    const [planIndex, setPlanIndex] = useState(0)
    const plan = !user
        ? StartNotLogin
        : plans.length
            ? plans[planIndex]
            : StartLogin
    const [basePlan, setBasePlan] = useState(plan)
    const [nextPlan, setNextPlan] = useState(null)
    const [fading, setFading] = useState(false)
    const [promoting, setPromoting] = useState(false)
    const [settling, setSettling] = useState(false)
    const fadeTimerRef = useRef(0)
    const fadeStartedRef = useRef(false)
    const baseImageRef = useRef(null)
    const [filters, setFilters] = useState({
        headcount: 1,
        startDate: '',
        endDate: '',
        companionType: '',
        theme: '',
        hasCar: false,
    })

    useEffect(() => {
        fetchMe().then(async (me) => {
            setUser(me)
            if (!me) {
                setPlans([])
                setPlanIndex(0)
                return
            }

            const list = await fetchMyPlans()
            setPlans((list ?? []).map(toHeroPlan))
            setPlanIndex(0)
        })
    }, [])

    useEffect(() => {
        return () => {
            if (frameRef.current) {
                cancelAnimationFrame(frameRef.current)
            }
        }
    }, [])

    useEffect(() => {
        plans.forEach((item) => {
            const image = new Image()
            image.src = item.regionImage
        })
    }, [plans])

    useEffect(() => {
        if (!user || plans.length < 2) {
            setPlanIndex(0)
            return undefined
        }

        const timer = window.setInterval(() => {
            setPlanIndex((current) => (current + 1) % plans.length)
        }, 5000)

        return () => window.clearInterval(timer)
    }, [user, plans.length])

    useEffect(() => {
        const same = basePlan.regionName === plan.regionName
            && basePlan.description === plan.description
            && basePlan.regionImage === plan.regionImage
        if (same) {
            return undefined
        }

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setBasePlan(plan)
            setNextPlan(null)
            setFading(false)
            setPromoting(false)
            setSettling(false)
            return undefined
        }

        fadeStartedRef.current = false
        setPromoting(false)
        setSettling(false)
        setNextPlan(plan)
        setFading(false)
        return undefined
    }, [plan, basePlan])

    useEffect(() => {
        return () => {
            if (fadeTimerRef.current) {
                window.clearTimeout(fadeTimerRef.current)
            }
        }
    }, [])

    useEffect(() => {
        if (!settling) {
            return undefined
        }
        const frame = window.requestAnimationFrame(() => setSettling(false))
        return () => window.cancelAnimationFrame(frame)
    }, [settling])

    useEffect(() => {
        stageRef.current?.querySelectorAll('img.start-bg').forEach(fitBackground)
    }, [basePlan, nextPlan])

    useEffect(() => {
        if (!promoting) {
            return
        }
        const image = baseImageRef.current
        const expected = basePlan.regionImage || StartLogin.regionImage
        if (image?.complete && (image.currentSrc || image.src).includes(expected)) {
            fitBackground(image)
            setNextPlan(null)
            setPromoting(false)
        }
    }, [promoting, basePlan])

    const beginPlanFade = () => {
        if (!nextPlan || fadeStartedRef.current) {
            return
        }
        fadeStartedRef.current = true
        window.requestAnimationFrame(() => setFading(true))
        window.clearTimeout(fadeTimerRef.current)
        fadeTimerRef.current = window.setTimeout(() => {
            setSettling(true)
            setBasePlan(nextPlan)
            setPromoting(true)
            setFading(false)
        }, 900)
    }

    const finishPlanPromote = () => {
        if (!promoting) {
            return
        }
        setNextPlan(null)
        setPromoting(false)
    }

    const applyMotion = () => {
        const stage = stageRef.current
        if (!stage) {
            loopingRef.current = false
            return
        }

        const current = currentRef.current
        const target = targetRef.current
        let moving = false

        for (const key of Object.keys(REST)) {
            current[key] += (target[key] - current[key]) * 0.16
            if (Math.abs(target[key] - current[key]) > 0.03) {
                moving = true
            }
        }

        stage.style.setProperty('--px', `${current.px.toFixed(2)}%`)
        stage.style.setProperty('--py', `${current.py.toFixed(2)}%`)
        stage.style.setProperty('--sx', `${current.sx.toFixed(3)}deg`)
        stage.style.setProperty('--sy', `${current.sy.toFixed(3)}deg`)

        if (moving) {
            frameRef.current = requestAnimationFrame(applyMotion)
            return
        }

        loopingRef.current = false
    }

    const startMotion = () => {
        if (loopingRef.current) {
            return
        }
        loopingRef.current = true
        frameRef.current = requestAnimationFrame(applyMotion)
    }

    const handlePointerMove = (event) => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            return
        }
        const stage = stageRef.current
        if (!stage) {
            return
        }
        const rect = stage.getBoundingClientRect()
        const px = ((event.clientX - rect.left) / rect.width) * 100
        const py = ((event.clientY - rect.top) / rect.height) * 100
        targetRef.current = {
            px,
            py,
            sx: (0.5 - py / 100) * 5,
            sy: ((px / 100) - 0.5) * 6,
        }
        startMotion()
    }

    const handlePointerLeave = () => {
        targetRef.current = { ...REST }
        startMotion()
    }

    const handleLogout = async () => {
        await logout()
        setUser(null)
        setPlans([])
        setPlanIndex(0)
    }

    const handleChange = (key, value) => {
        setFilters((prev) => ({ ...prev, [key]: value }))
    }

    return (
        <div className="page start-home">
            <div
                ref={stageRef}
                className="start-form"
                onPointerMove={handlePointerMove}
                onPointerLeave={handlePointerLeave}
                onPointerCancel={handlePointerLeave}
            >
                <img
                    ref={(node) => {
                        baseImageRef.current = node
                        if (node?.complete) {
                            fitBackground(node)
                        }
                    }}
                    className="start-bg"
                    src={basePlan.regionImage || StartLogin.regionImage}
                    alt=""
                    onLoad={(event) => {
                        fitBackground(event.currentTarget)
                        finishPlanPromote()
                    }}
                />
                {nextPlan && (
                    <img
                        className={`start-bg start-bg-next ${fading || promoting ? 'is-on' : ''}`}
                        src={nextPlan.regionImage || StartLogin.regionImage}
                        alt=""
                        onLoad={(event) => {
                            fitBackground(event.currentTarget)
                            beginPlanFade()
                        }}
                        ref={(node) => {
                            if (node?.complete) {
                                fitBackground(node)
                                beginPlanFade()
                            }
                        }}
                    />
                )}
                <div className="start-glare" />
                <div className="start-haze" />

                <header className="start-header">
                    <div className="brand-lockup">
                        <span className="brand-logo">GMG</span>
                    </div>
                    {user ? (
                        <div className="header-actions">
                            <button
                                type="button"
                                className="plans-button"
                                onClick={() => navigate('/plans')}
                            >
                                계획목록
                            </button>
                            <button
                                type="button"
                                className="logout-button"
                                onClick={handleLogout}
                            >
                                로그아웃
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            className="login-button"
                            onClick={() => navigate('/login')}
                        >
                            로그인
                        </button>
                    )}
                </header>

                <div className="start-main">
                    <section className={`plan-hero ${fading ? 'is-fading' : ''} ${settling ? 'is-settling' : ''}`}>
                        <div className="plan-hero-copy">
                            <strong>{basePlan.regionName}</strong>
                            <p>{basePlan.description}</p>
                        </div>
                        {nextPlan && (
                            <div className={`plan-hero-copy plan-hero-next ${fading || promoting ? 'is-on' : ''}`}>
                                <strong>{nextPlan.regionName}</strong>
                                <p>{nextPlan.description}</p>
                            </div>
                        )}
                    </section>

                    <div className="filter-sheet gmg-filter-glass">
                        <h2>어떤 여행을 떠날까요?</h2>
                        <FilterBar filters={filters} onChange={handleChange} />
                    </div>

                    <div className="start-cta">
                        <button
                            type="button"
                            className="pick-button"
                            onClick={() => navigate('/home', { state: filters })}
                        >
                            랜덤 여행지 뽑기
                        </button>
                        <p className="pick-hint">
                            조건에 맞는 국내 여행지를 무작위로 추천해드려요
                        </p>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default StartPage
