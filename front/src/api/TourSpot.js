const BASE_URL = 'http://localhost:8080'

export async function fetchTourSpots({ lDongRegnCd, lDongSignguCd }) {
    const params = new URLSearchParams({ lDongRegnCd })
    if (lDongSignguCd) params.append('lDongSignguCd', lDongSignguCd)

    const res = await fetch(`${BASE_URL}/api/tour-spots?${params}`, {
        credentials: 'include',
    })
    if (!res.ok) {
        throw new Error('관광지 정보를 불러오지 못했습니다.')
    }
    return res.json() // 백엔드에서 produces=JSON 설정해뒀으니 바로 json()
}

// 평점순 TOP20 조회 (DB에 미리 저장된 장소+별점)
export async function fetchTop20({ regionCode, sigunguCode, category }) {
    const params = new URLSearchParams({ regionCode })
    if (sigunguCode) params.append('sigunguCode', sigunguCode)
    if (category) params.append('category', category)
    const res = await
        fetch(`${BASE_URL}/api/spots/top20?${params}`, {
            credentials: 'include',
        })
    if (!res.ok) {
        throw new Error('TOP20을 불러오지못했습니다.')
    }
    return res.json() // TopSpotResponse 배열
}