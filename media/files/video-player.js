
(() => {
const syncElement = document.querySelector('[data-sync]');
if (!syncElement) {
    console.log('No element has data-sync attribute');
    return;
}

// Read sync data
let sync;

try {
    sync = JSON.parse(syncElement.dataset.sync);
}
catch(error) {
    console.error('data-sync attribute cannot be read as a JSON object', error);
    return;
}

// Check sync data
if (
    !Array.isArray(sync) ||
    sync.length < 2 ||
    typeof sync[0].time !== "number" ||
    typeof sync[0]["x-offset"] !== "number" ||
    typeof sync[1].time !== "number" ||
    typeof sync[1]["x-offset"] !== "number") {
    console.error('Data-sync format is not valid', sync);
    return;
}
// Sync points
const TIME_1 = sync[0].time;
const X_1 = sync[0]["x-offset"];
const TIME_2 = sync[sync.length - 1].time;
const X_2 = sync[sync.length - 1]["x-offset"];
const PIXELS_PER_SECOND = (X_2 - X_1) / (TIME_2 - TIME_1);

// Score
const score = syncElement.querySelector('svg');

if (!score) {
    console.error("No SVG score found");
    return;
}

// Time to X conversion
function timeToX(time) {
    // Linear interpolation between the 1st and the last sync point
    return X_1 + (time - TIME_1) * PIXELS_PER_SECOND;
}

// YouTube video
const iframe = syncElement.querySelector('iframe');

// Enable YouTube javascript API
const url = new URL(iframe.src, window.location.href);

url.searchParams.set("enablejsapi", "1");
url.searchParams.set(
    "origin",
    window.location.origin);
iframe.src = url.toString();

// End of the video
let endTimeout = null;
function onPlayerStateChange(event) {

    if (event.data === YT.PlayerState.ENDED) {

        clearTimeout(endTimeout);

        // Wait for 4 seconds after the end of the video
        endTimeout = setTimeout(() => {
            score.style.transform = "translateX(0px)";
        }, 4000);
    }
}

// Load YouTube API
let player = null;
window.onYouTubeIframeAPIReady = function () {
    player = new YT.Player(
            iframe, {
            events: {
                onReady: onPlayerReady,
                onStateChange: onPlayerStateChange
            }
        });
};

// Load YouTube API if it is not loaded yet
if (!window.YT) {
    const tag = document.createElement("script");
    tag.src =
        "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
} else {
    window.onYouTubeIframeAPIReady();
}

// Translate the score
function onPlayerReady() {
    requestAnimationFrame(updateScore);
}

function updateScore() {
    if (
        player &&
        typeof player.getCurrentTime === "function") {
        const time = player.getCurrentTime();
        const x = timeToX(time);
        const parentWidth =
            score.parentElement
            .getBoundingClientRect()
            .width;
        const targetX = parentWidth * 0.33;
        // Do not translate until 33% of the screen
        const translateX = Math.min(0, targetX - x);
        score.style.transform = `translateX(${translateX}px)`;
    }
    requestAnimationFrame(updateScore);
}

})();
