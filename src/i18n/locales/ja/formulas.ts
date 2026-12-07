// formulas — Japanese
export default {
  holdingCost: '年間在庫保管コスト',
  totalCost: '年間総コスト',
  withinTier: '価格帯 j の範囲内',
  firstDerivative: '1 階導関数',
  secondDerivative: '2 階導関数',
  theoreticalEoq: '理論的な経済的発注量',
  methodTitleEnb: '最大在庫（I_enb）基準のコスト計算',
  methodTitleAvg: '平均在庫（Ī）基準のコスト計算',
  commonIntro: '<strong>共通の式。</strong>発注の合計金額は、各価格帯に属する数量にその単価を掛けて合計することで求められます：',
  methodIntro: '<strong>{title}。</strong>貴社が選択した方法に基づきます：',
  convexity:
    '{aPositive} かつ単価は価格帯をまたいで上がらないため {bracketPositive} となります。したがって {secondPositive} であり、{firstZero} を満たす点 {q0} は価格帯内で最小のコストを与えます。値が自身の範囲 {range} に入らない場合、その価格帯には有効な解がなく、比較の対象になりません。段階的割引では価格の区切り点が最小コストを与えることはないため、割引の区切り点は別途候補にはなりません。',
};
