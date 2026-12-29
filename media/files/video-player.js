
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
    !sync.every(point =>
        point !== null &&
        typeof point === "object" &&
        typeof point.time === "number" &&
        Number.isFinite(point.time) &&
        typeof point["x-offset"] === "number" &&
        Number.isFinite(point["x-offset"])
    )
) {
    console.error('Data-sync format is not valid', sync);
    return;
}
// Check that timestamps are correctly ordered.
for (let i = 1; i < sync.length; i++) {
    if (sync[i].time <= sync[i - 1].time) {
        console.error(
            'Sync points must have strictly increasing times',
            sync
        );
        return;
    }
}
// Time to X conversion
function timeToX(time) {
     // X is constant before the first sync point
    if (time <= sync[0].time) {
        return sync[0]["x-offset"];
    }
    // and after the last sync point
    if (time >= sync[sync.length - 1].time) {
        return sync[sync.length - 1]["x-offset"];
    }
	// Linear interpolation in between
    // 1. Look for the points surrounding the current time
    for (let i = 0; i < sync.length - 1; i++) {

        const point1 = sync[i];
        const point2 = sync[i + 1];

        if ( time >= point1.time && time <= point2.time ) {
            // 2. Linear interpolation
            const ratio = (time - point1.time) / (point2.time - point1.time);
            return point1["x-offset"] + ratio * ( point2["x-offset"] - point1["x-offset"] );
        }
    }
    return sync[sync.length - 1]["x-offset"]; // By default return the last sync point x-offset
}

// Score
const score = syncElement.querySelector('svg');

if (!score) {
    console.error("No SVG score found");
    return;
}

const scoreHeight = score.getBoundingClientRect().height;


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
