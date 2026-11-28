/* 모든 기능이 등록된 뒤에 시작한다 */
try {
  CD.boot();
} finally {
  // 스크립트가 오기 전에 보이던 뼈대(index.html의 #boot)를 본문을 그린 같은 순간에 지운다
  const boot = document.getElementById('boot');
  if (boot) boot.remove();
}
