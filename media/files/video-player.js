
(() => {
// Read sync data from the HTML document
const syncElement = document.querySelector('[data-sync]');
if (!syncElement) {
    console.log('No element has data-sync attribute');
    return;
}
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

const scoreHeight = score.getBoundingClientRect().height;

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

// Handle state events coming from YouTube player
let endTimeout = null;
let playerState = -1;
function onPlayerStateChange(event) {
	let newState = -1;
    newState = event['data'];
	playerState = newState;
    console.log("YouTube player state has changed to " + newState);
    if (newState === YT.PlayerState.ENDED) {
		console.log("YouTube video playing has ended");
        clearTimeout(endTimeout);
        // Wait for 4 seconds after the end of the video, then reset its position
        endTimeout = setTimeout(() => {
            score.style.transform = "translateX(0px)";
			// Remove the highlight
		    let highlightElement = document.getElementById("highlight");
		    if (highlightElement) { highlightElement.remove(); }
        }, 4000);
    }
	if (newState === YT.PlayerState.PLAYING) {
	    requestAnimationFrame(translateScore);
    }
}
// Load YouTube API
let player = null;
window.onYouTubeIframeAPIReady = function () {
    player = new YT.Player(
            iframe, {
            events: {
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
function translateScore() {
    if (
        player &&
        typeof player.getCurrentTime === "function") {
        const time = player.getCurrentTime();
        const x = timeToX(time);
        const scoreWidth =
            score.parentElement
            .getBoundingClientRect()
            .width;
        const translateScoreX = Math.min(0, scoreWidth * 0.33 - x); // Do not translate the score until 33% of the screen
        score.style.transform = `translateX(${translateScoreX}px)`;
		if (document.getElementById("highlight") == null) {
		    // Append highlight div element
			score.insertAdjacentHTML("afterend", `<div id="highlight" class="highlight" style="height:${scoreHeight}px"></div>`);
		} else {
		    const translateHighlightX = Math.min(scoreWidth * 0.25, x); // Translate the highlight up to 25% of the screen
            document.getElementById("highlight").style.left = `${translateHighlightX}px`;
		}
    }
    if (playerState === YT.PlayerState.PLAYING) {
		requestAnimationFrame(translateScore);
	}
}

})();
