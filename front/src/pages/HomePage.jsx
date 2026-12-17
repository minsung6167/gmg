import { useNavigate, useLocation } from 'react-router-dom'   // useLocation 추가
import { useEffect, useRef, useState } from 'react'
import FilterBar from '../components/FilterBar'
import FilterSummary from '../components/FilterSummary'
import { CITY_COORDINATES } from '../data/cityList'
import { fetchTop20 } from '../api/TourSpot'
import { createPlan } from '../api/Plan'
import './HomePage.css'
const THEME_TABS = [
    { key: '관광지', label: '관광지' },
    { key: '레저스포츠', label: '레저/스포츠' },
    { key: '식당', label: '음식점' },
    { key: '축제', label: '축제' },
]
function HomePage() {
    const location = useLocation()   // 추가 — StartPage에서 넘긴 state 읽기
    // StartPage에서 필터를 들고 왔으면 그 값을, 아니면(직접 /home 접속 등) 기존 기본값을 사용
    const [filters, setFilters] = useState(
        location.state ?? {
            headcount: 1,
            startDate: '',
            endDate: '',
            companionType: '',
            theme: '',
            hasCar: false,
        }
    )
    const handleChange = (key, value) => {
        setFilters((prev) => ({ ...prev, [key]: value }))
    }
    const [isFilterOpen, setIsFilterOpen] = useState(true)
    // 랜덤으로 뽑힌 지역 정보 (cityList.js의 한 항목: name/x/y/lDongRegnCd/lDongSignguCd/themes 등)
    const [pickedCity, setPickedCity] = useState(null)
    // TourAPI에서 받아온 관광지 목록 (최대 20개)
    const [spots, setSpots] = useState([])
    const [activeTheme, setActiveTheme] = useState('관광지')
    // 카카오맵 인스턴스를 담아두는 ref — useEffect 안에서만 쓰면 handleRandomClick에서 재사용이 안 되기 때문에 ref로 보관
    const mapRef = useRef(null)
    // 지역 마커는 한 번에 하나만 존재해야 하므로 단일 값으로 보관 (재뽑기 시 이전 마커 제거용)
    const regionMarkerRef = useRef(null)
    // TOP3 관광지 마커는 3개가 동시에 존재하므로 배열로 보관 (재뽑기 시 전부 제거용)
    const spotMarkersRef = useRef([])
    // TOP3 마커에 연결된 정보창(InfoWindow)들 — 재뽑기 시 열려있는 걸 닫기 위해 보관
    const infoWindowsRef = useRef([])
    const navigate = useNavigate()   // 추가
    // 카카오맵 SDK가 로드된 뒤 #map 요소에 지도를 1회만 생성 (최초 렌더링 시 한 번)
    useEffect(() => {
        if (!window.kakao || !window.kakao.maps) return
        const container = document.getElementById('map')
        if (!container) return
        mapRef.current = new window.kakao.maps.Map(container, {
            center: new window.kakao.maps.LatLng(36.5, 127.9), // 대한민국 중앙 부근 기본 좌표
            level: 13, // 전국이 보이는 줌 레벨
        })
    }, [])
    // "랜덤 돌리기" 버튼 클릭 시 실행되는 전체 흐름
    // 1) 테마 필터로 85개 지역 중 후보를 좁혀서 랜덤 선택
    // 2) 지도를 그 지역으로 이동시키고 지역 마커 표시
    // 3) 백엔드(/api/tour-spots)를 통해 그 지역의 관광지 최대 20개 조회
    // 4) 응답 앞에서 3개를 TOP3로 간주해 마커 표시 (평점 로직 없음, 추후 고도화 예정)
    // 5) TOP3 마커 클릭 시 사진+이름+주소가 담긴 정보창 표시
    const handleRandomClick = async () => {
        // 1) 테마 필터링 + 랜덤 선택
        // filters.theme이 비어있으면(선택 안함) 85개 전체가 후보, 아니면 themes 배열에 그 테마가 포함된 도시만 후보
        const candidates = filters.theme
            ? CITY_COORDINATES.filter((city) => city.themes.includes(filters.theme))
            : CITY_COORDINATES
        const city = candidates[Math.floor(Math.random() * candidates.length)]
        setPickedCity(city)
        // 2) 지도 이동 + 지역 마커 표시
        const position = new window.kakao.maps.LatLng(city.y, city.x)
        mapRef.current.setCenter(position)
        mapRef.current.setLevel(10)   // 추가 — 숫자가 작을수록 더 확대됨
        if (regionMarkerRef.current) {
            regionMarkerRef.current.setMap(null) // 이전 지역 마커 제거 (재뽑기 시 중복 방지)
        }
        regionMarkerRef.current = new window.kakao.maps.Marker({
            map: mapRef.current,
            position,
        })
        // 3) TourAPI 조회 (백엔드가 서비스키를 붙여서 대신 호출해주는 프록시 API)
        try {
            // 3) 평점순 TOP20 조회 → spots에 20곳 저장
            const lists = await Promise.all(
                THEME_TABS.map((tab) =>
                    fetchTop20({
                        regionCode: city.lDongRegnCd,
                        sigunguCode: city.lDongSignguCd,
                        category: tab.key,
                    })
                )
            )
            const allSpots = lists.flat() // 최대 80개
            setSpots(allSpots)
            setActiveTheme('관광지')
            // 첫 화면 마커용: 관광지 TOP5
            const items = allSpots
                .filter((s) => s.category === '관광지')
                .slice(0, 5)
            // 이전 마커/정보창 제거
            spotMarkersRef.current.forEach((marker) => marker.setMap(null))
            spotMarkersRef.current = []
            infoWindowsRef.current.forEach((infoWindow) => infoWindow.close())
            infoWindowsRef.current = []
            const flagMarkerImage = new window.kakao.maps.MarkerImage(
                'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
                    '<svg xmlns="http://www.w3.org/2000/svg" width="33" height="33"><text y="32" font-size="30">🚩</text></svg>'
                ),
                new window.kakao.maps.Size(33, 33)
            )
            // 지도 마커는 상위 5개
            items.slice(0, 5).forEach((spot) => {
                if (spot.mapy == null || spot.mapx == null) return
                const spotPosition = new window.kakao.maps.LatLng(spot.mapy, spot.mapx)
                const marker = new window.kakao.maps.Marker({
                    map: mapRef.current,
                    position: spotPosition,
                    image: flagMarkerImage,
                })
                spotMarkersRef.current.push(marker)
                const infoWindow = new window.kakao.maps.InfoWindow({
                    content: `
                            <div style="padding:8px; max-width:200px;">
                                ${spot.image ? `<img src="${spot.image}" style="width:100%; border-radius:4px;" />` : ''}
                                <p style="margin:6px 0 2px; font-weight:600;">${spot.title}</p>
                                <p style="margin:0; font-size:12px; color:#666;">${spot.addr ?? ''}</p>
                                <p style="margin:4px 0 0; font-size:12px;">${spot.rating != null ? `★ ${spot.rating}` : '평점 없음'}</p>
                            </div>
                        `,
                })
                infoWindowsRef.current.push(infoWindow)
                window.kakao.maps.event.addListener(marker, 'click', () => {
                    infoWindow.open(mapRef.current, marker)
                })
            })
        } catch (error) {
            console.error(error)
            alert('관광지 정보를 불러오지 못했습니다.')
        }
    }
    // "이 지역으로 계획짜기" 클릭 시: DB에 계획 저장 후 받은 id로 ResultPage 이동
    const handleGoToResult = async () => {
        if (!filters.startDate || !filters.endDate) {
            alert('가는날/오는날을 선택해주세요.')
            return
        }
        try {
            const plan = await createPlan({
                regionName: pickedCity.name,
                regionImage: spots[0]?.image ?? '',
                headcount: filters.headcount,
                startDate: filters.startDate,
                endDate: filters.endDate,
                companionType: filters.companionType,
                theme: filters.theme,
                hasCar: filters.hasCar,
                lDongRegnCd: pickedCity.lDongRegnCd,
                lDongSignguCd: pickedCity.lDongSignguCd,
            })
            navigate(`/plans/${plan.id}/result`, { state: { spots } })
        } catch (error) {
            console.error(error)
            alert('로그인을 해주세요.')
        }
    }
    return (
        <div className="page">
            <div className="home-page">
                <div className="filter-area">
                    {isFilterOpen ? (
                        <div className="filter-panel gmg-filter-glass">
                            <FilterBar filters={filters} onChange={handleChange} />
                            <button className="filter-save-btn" onClick={() => setIsFilterOpen(false)}>
                                필터 저장
                            </button>
                        </div>
                    ) : (
                        <FilterSummary filters={filters} onClick={() => setIsFilterOpen(true)} />
                    )}
                </div>
                <div className="map-area">
                    <div id="map" className="map-box" />
                </div>
                {pickedCity && (
                    <div className="city-info">
                        <h3>{pickedCity.name}</h3>
                        <p>{pickedCity.description}</p>
                        <div className="theme-tabs">
                            {THEME_TABS.map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    className={activeTheme === tab.key ? 'active'
                                        : ''}
                                    onClick={() => setActiveTheme(tab.key)}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                        <ul className="spot-list">
                            {spots
                                .filter((s) => s.category === activeTheme)
                                .slice(0, 5)
                                .map((spot, i) => (
                                    <li key={spot.contentId} className="spot-item">
                                        <span className="spot-rank">{i + 1}</span>
                                        <div className="spot-text">
                                            <strong className="spot-title">{spot.title}</strong>
                                            <p className="spot-desc">
                                                {spot.addr || (spot.rating != null ? `★ ${spot.rating}` : '설명 없음')}
                                            </p>
                                        </div>
                                        <span className="spot-cat">
                                            {spot.category === '식당' ? '음식점' : spot.category}
                                        </span>
                                    </li>
                                ))}
                        </ul>
                    </div>
                )}
                <div className="button-area">
                    {pickedCity ? (
                        <div className="button-row">
                            <button className="result-btn result-btn--secondary" onClick={handleRandomClick}>다시 돌리기</button>
                            <button className="result-btn result-btn--primary" onClick={handleGoToResult}>이 지역으로 계획짜기</button>
                        </div>
                    ) : (
                        <button className="random-btn" onClick={handleRandomClick}>랜덤 돌리기</button>
                    )}
                </div>
            </div>
        </div>
    )
}
export default HomePage