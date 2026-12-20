const detailMotion = matchMedia('(prefers-reduced-motion: reduce)');
let detailVideo;

function detailVideoPoster(video) {
  return video.closest('.detail-media').querySelector('.detail-media-link');
}

function showVideoPoster(video) {
  video.pause();
  video.hidden = true;
  detailVideoPoster(video).hidden = false;
  video.closest('.detail-media').querySelector('.detail-video-play').hidden = false;
}

async function playDetailVideo(video, trigger) {
  try {
    await video.play();
    if (!video.isConnected || video !== detailVideo) {
      video.pause();
      return;
    }
    video.hidden = false;
    detailVideoPoster(video).hidden = true;
    if (trigger === document.activeElement) video.focus();
    video.closest('.detail-media').querySelector('.detail-video-play').hidden = true;
  } catch {
    showVideoPoster(video);
  }
}

function syncDetailVideo() {
  const video = document.querySelector('.detail-media video');
  if (detailVideo && (detailVideo !== video || detailMotion.matches)) showVideoPoster(detailVideo);
  if (!video) {
    detailVideo = null;
    return;
  }
  if (detailVideo === video) return;
  detailVideo = video;
  showVideoPoster(video);
  if (!detailMotion.matches) void playDetailVideo(video);
}

document.addEventListener('click', (event) => {
  const play = event.target.closest('.detail-video-play');
  if (play && detailVideo) {
    void playDetailVideo(detailVideo, play);
    return;
  }
  const link = event.target.closest('.detail-media-link');
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const dialog = link.closest('.detail-composed').querySelector('.detail-image-dialog');
  if (typeof dialog.showModal !== 'function') return;
  event.preventDefault();
  const image = dialog.querySelector('img');
  image.alt = link.querySelector('img').alt;
  image.src = link.href;
  dialog.addEventListener('close', () => {
    image.removeAttribute('src');
    if (link.isConnected) link.focus();
  }, { once: true });
  dialog.showModal();
});
document.addEventListener('portfolio:languagechange', syncDetailVideo);
detailMotion.addEventListener('change', syncDetailVideo);
syncDetailVideo();
