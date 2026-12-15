import { useEffect, useState } from 'react'
import { useParams, useLocation } from 'react-router-dom'
import FilterSummary from '../components/FilterSummary'
import { fetchPlan } from '../api/Plan'
import { fetchFavorites, addFavorite, removeFavorite } from '../api/Favorite'
import { fetchTop20 } from '../api/TourSpot'

import './ResultPage.css'

const THEME_TABS = [
    { key: '관광지', label: '관광지' },
    { key: '레저스포츠', label: '레저/스포츠' },
    { key: '식당', label: '음식점' },
    { key: '축제', label: '축제' },
]

function placeFromSpot(spot) {
    return {
        id: Number(spot.contentId),
        name: spot.title,
        image: spot.image,
        rating: spot.rating ?? null,
        mapx: spot.mapx,
        mapy: spot.mapy,
        category: spot.category,
    }
}

function ResultPage() {
    const { planId } = useParams()
    const location = useLocation()
    const [plan, setPlan] = useState(null)
    const [loading, setLoading] = useState(true)
    const [activeTheme, setActiveTheme] = useState('관광지')
    const [places, setPlaces] = useState(
        (location.state?.spots ?? []).map(placeFromSpot)
    )
    const [favoriteIds, setFavoriteIds] = useState([])

    useEffect(() => {
        fetchPlan(planId)
            .then(setPlan)
            .catch(() => setPlan(null))
            .finally(() => setLoading(false))
    }, [planId])

    useEffect(() => {
        const passed = location.state?.spots
        if (passed != null && passed.length > 0) {
            setPlaces(passed.map(placeFromSpot))
            return
        }
        if (plan == null || plan.regionCode == null) {
            return
        }
        Promise.all(
            THEME_TABS.map((tab) =>
                fetchTop20({
                    regionCode: plan.regionCode,
                    sigunguCode: plan.sigunguCode,
                    category: tab.key,
                })
            )
        ).then((lists) => {
            setPlaces(lists.flat().map(placeFromSpot))
        })
    }, [plan, location.state])

    useEffect(() => {
        fetchFavorites(planId).then((favorites) => {
            setFavoriteIds(favorites.map((favorite) => favorite.placeId))
        })
    }, [planId])

    const toggleFavorite = async (place) => {
        if (favoriteIds.includes(place.id)) {
            const ok = await removeFavorite(planId, place.id)
            if (ok) {
                setFavoriteIds(favoriteIds.filter((id) => id !== place.id))
            }
        } else {
            const ok = await addFavorite(planId, place)
            if (ok) {
                setFavoriteIds([...favoriteIds, place.id])
            }
        }
    }

    const shownPlaces = places.filter((place) => place.category === activeTheme)

    if (loading) {
        return <div className="page">계획을 불러오는 중이에요...</div>
    }
    if (plan === null) {
        return <div className="page">계획을 불러올 수 없어요. 로그인 상태를 확인해주세요.</div>
    }

    return (
        <div className="page">
            <div className="result-page">
                <div className="info-area">
                    <div className="main-image">
                        <img className="region-photo"
                            src={plan.regionImage}
                            alt={plan.regionName} />
                        <h1 className="region-name">{plan.regionName}</h1>
                        <button className="share-button">공유</button>
                    </div>
                    <FilterSummary filters={plan} />
                </div>

                <div className="list-area">
                    <h2 className="list-title">가볼만한 곳</h2>
                    <div className="result-tabs">
                        {THEME_TABS.map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                className={activeTheme === tab.key ? 'active' : ''}
                                onClick={() => setActiveTheme(tab.key)}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                    <ul className="place-list">
                        {shownPlaces.map((place) => (
                            <li key={place.id} className="place-item">
                                <img className="place-photo"
                                    src={place.image}
                                    alt={place.name} />
                                <div className="place-info">
                                    <h3 className="place-name">{place.name}</h3>
                                    {/* <p className="place-rating">
                                        {place.rating !== null ? `★ ${place.rating}` : '평점 없음'}
                                    </p> */}
                                </div>
                                <button className="favorite-button" aria-label={`${place.name} 즐겨찾기`} onClick={() => toggleFavorite(place)}>
                                    {favoriteIds.includes(place.id) ? '★' : '☆'}
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </div>
    )
}

export default ResultPage