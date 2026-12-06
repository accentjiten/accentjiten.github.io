/*

accentjiten - Japanese pitch accent dictionary
https://github.com/accentjiten
Copyright (c) 2024-2025 accentjiten

*/

init().then(
	() => { },
	(error) => {
		console.error(error);
	}
);

async function init() {
	"use strict";
	
	const titleElem = document.getElementsByTagName("h1")[0];
	titleElem.innerHTML = "accentjiten [beta]<br><br>読み込み中...<br>Loading...";
	
	const filterPronunciationSources = getFilterPronunciationSourcesFunc();
	
	const worker = (() => {
		let error = null;
		try {
			const ret = new Worker("accentjiten.worker.js");
			ret.addEventListener("message", (event) => handleWorkerResponse(event.data));
			ret.postMessage({name: "loadstart"});
			return ret;
		} catch (e) {
			error = e;
		} finally {
			if (error) {
				handleWorkerResponse({name: "loaderror"});
			}
		}
	})();
	
	let searchResults;
	let searchResultsChild;
	let searchResultsDesc;
	
	let searchID = 0;
	let searchQuery;
	let nEntryElems = 0;
	const QUERY_MAX_LENGTH = 50;
	const MAX_ENTRY_ELEMS = 500;
	
	let searchResultsConjugations;
	
	function handleWorkerResponse(data) {
		switch (data.name) {
			
			case "loadsuccess": {
				titleElem.innerHTML = "accentjiten [beta]";
				const inputDiv = document.createElement("div");
				inputDiv.setAttribute("class", "search-bar");
				const input = document.createElement("input");
				input.setAttribute("type", "text");
				input.setAttribute("placeholder", "単語を検索 - Search...");
				input.setAttribute("tabindex", "0");
				inputDiv.appendChild(input);
				document.body.appendChild(inputDiv);
				searchResults = document.createElement("main");
				document.body.appendChild(searchResults);
				input.addEventListener("input", (event) => {
					const query = input.value;
					searchID += 1;
					nEntryElems = 0;
					if (query.length === 0) {
						searchQuery = null;
						handleWorkerResponse(
							{name: "searchresults", results: {searchID: searchID, end: true, nTotalResults: 0}});
					} else if (query.length > QUERY_MAX_LENGTH) {
						searchQuery = query.substring(0, QUERY_MAX_LENGTH) + "...";
						handleWorkerResponse(
							{name: "searchresults", results: {searchID: searchID, end: true, nTotalResults: 0}});
					} else {
						searchQuery = query;
						worker.postMessage({name: "searchstart", query: query, searchID: searchID});
					}
				});
				document.addEventListener("keydown", (event) => {
					if (!event.altKey && !event.ctrlKey && !event.isComposing
							&& document.activeElement !== input && event.key === '/') {
						input.focus();
						input.setSelectionRange(input.value.length, input.value.length);
						event.preventDefault();
					}
				});
				input.focus();
				break;
			}
			
			case "loaderror": {
				titleElem.innerHTML = "accentjiten [beta]<br><br>Error";
				break;
			}
			
			case "searchresults": {
				const results = data.results;
				const end = results.end;
				const entries = results.entries;
				const nTotalResults = results.nTotalResults;
				if (results.searchID === searchID) {
					if (end || (entries && entries.length > 0)) {
						
						if (nEntryElems === 0) {
							if (searchResultsChild) {
								searchResults.removeChild(searchResultsChild);
							}
							searchResultsConjugations = [];
							searchResultsChild = document.createElement("span");
							
							if (searchQuery) {
								const descElem = document.createElement("div");
								descElem.setAttribute("class", "results-counter");
								const descElemChild1 = document.createElement("span");
								descElemChild1.textContent = "検索中";
								const descElemChild2 = document.createElement("b");
								descElemChild2.textContent = searchQuery;
								const descElemChild3 = document.createElement("span");
								descElemChild3.textContent = "\"";
								descElem.appendChild(descElemChild1);
								descElem.appendChild(descElemChild2);
								descElem.appendChild(descElemChild3);
								searchResultsChild.appendChild(descElem);
								searchResultsDesc = descElemChild1;
							}
							
							searchResults.appendChild(searchResultsChild);
						}
						
						if (entries) {
							for (const entry of entries) {
								const entryElem = createEntryElem(entry);
								if (entryElem) {
									const conjugations = entry.conjugations;
									if (conjugations) {
										searchResultsConjugations.push(
											{entryElem: entryElem, conjugations: conjugations});
										processSearchResultConjugations(searchResultsConjugations.length - 1, true);
									}
									
									searchResultsChild.appendChild(entryElem);
									
									nEntryElems += 1;
									if (nEntryElems === MAX_ENTRY_ELEMS) {
										break;
									}
								}
							}
							if (end && nEntryElems === 0) {
								searchResultsDesc.textContent = "何も見つかりませんでした - \"";
							} else if (end && nEntryElems >= MAX_ENTRY_ELEMS) {
								searchResultsDesc.textContent = MAX_ENTRY_ELEMS + "件を表示中 - \"";
							} else {
								searchResultsDesc.textContent = nEntryElems + "件 - \"";
							}
						}
					}
					
					if (!end && nEntryElems !== MAX_ENTRY_ELEMS) {
						worker.postMessage({name: "searchcontinue"});
					}
				}
				break;
			}
			
		}
	}
	
	function createEntryElem(entry) {
		const entryElem = document.createElement("div");
		entryElem.setAttribute("class", "entry");
		
		const midashigo = entry.word;
		const pronunciations = entry.pronunciations;
		
		const mainTable = document.createElement("table");
		const mainTableTr = document.createElement("tr");
		
		const midashigoSpan = document.createElement("span");
		midashigoSpan.textContent = midashigo;
		const midashigoElem = document.createElement("span");
		midashigoElem.setAttribute("class", "entry-title");
		midashigoElem.appendChild(midashigoSpan);
		const midashigoTd = document.createElement("td");
		midashigoTd.appendChild(midashigoElem);
		mainTableTr.appendChild(midashigoTd);
		
		const pronunciationTable = document.createElement("table");
		let nPronunciations = 0;
		
		for (let i = 0; i < pronunciations.length; i++) {
			const pronunciation = pronunciations[i];
			const sources = filterPronunciationSources(pronunciation.sources);
			
			if (sources.length == 0) {
				continue;
			}
			
			const subtable = document.createElement("table");
			const subtableTr = document.createElement("tr");
			const tableTr = document.createElement("tr");
			
			const pronunciationElem = createAccentElem(pronunciation.accent, pronunciation.tokenizedKana);
			const pronunciationTd = document.createElement("td");
			pronunciationTd.setAttribute("class", "data-content");
			pronunciationTd.appendChild(pronunciationElem);
			
			const sourcesCounterElem = document.createElement("span");
			sourcesCounterElem.setAttribute("class", "source-counter");
			sourcesCounterElem.textContent = "×" + sources.length;
			const sourcesCounterTd = document.createElement("td");
			sourcesCounterTd.appendChild(sourcesCounterElem);
			
			const sourcesElem = document.createElement("span");
			sourcesElem.setAttribute("class", "sources");
			sourcesElem.textContent = " " + sources.join(", ");
			const sourcesElemTd = document.createElement("td");
			sourcesElemTd.appendChild(sourcesElem);
			
			subtable.appendChild(subtableTr);
			
			subtableTr.appendChild(pronunciationTd);
			subtableTr.appendChild(sourcesCounterTd);
			subtableTr.appendChild(sourcesElemTd);
			
			tableTr.appendChild(subtableTr);
			
			pronunciationTable.appendChild(tableTr);
			nPronunciations++;
		}
		mainTableTr.appendChild(pronunciationTable);
		
		mainTable.appendChild(mainTableTr);
		entryElem.appendChild(mainTable);
		
		if (nPronunciations > 0) {
			return entryElem;
		}
	}
	
	function createAccentElem(accent, tokenizedKana) {
		const elem = document.createElement("span");
		
		let tokenI = 0;
		for (const accSplit of accent.split("+")) {
			const div = document.createElement("div");
			div.className = "tonetext";
			
			const H_CHARCODE = "H".charCodeAt(0);
			let accentI = 0;
			const accentN = accSplit.substring(0, accSplit.indexOf("-")).length;
			while (accentI < accentN) {
				const token = tokenizedKana[tokenI];
				const nextToken = tokenizedKana[tokenI + 1];
				tokenI = tokenI + 1;
				const tokenIsHigh = accSplit.charCodeAt(
					accentI === accSplit.length - 2 ? accSplit.length - 1 : accentI)
						=== H_CHARCODE;
				const nextTokenIsHigh =
					token.type !== "mora" ? tokenIsHigh :
						!nextToken ? accSplit.charCodeAt(accSplit.length - 1) === H_CHARCODE :
							accSplit.charCodeAt(accentI === accSplit.length - 3
								? accSplit.length - 1 : accentI + 1) === H_CHARCODE;
				
				const tokenElem = document.createElement("span");
				tokenElem.textContent = token.value;
				tokenElem.className = tokenIsHigh
					? nextTokenIsHigh ? "hightone" : "hightonenextlow"
					: nextTokenIsHigh ? "lowtonenexthigh" : "lowtone";
				div.appendChild(tokenElem);
				
				if (token.type === "mora") {
					accentI += 1;
				}
			}
			elem.appendChild(div);
			
			if (tokenI < tokenizedKana.length) {
				const nakaguroDiv = document.createElement("div");
				nakaguroDiv.className = "tonetext";
				nakaguroDiv.append("・");
				elem.appendChild(nakaguroDiv);
			}
		}
		
		return elem;
	}
	
	function processSearchResultConjugations(index, initializing) {
		const obj = searchResultsConjugations[index];
		const entryElem = obj.entryElem;
		const conjugations = obj.conjugations;
		
		const isVerb = conjugations.length == 11;
		const btnTextShow = isVerb
			? "活用形を表示 - Show conjugation▼"
			: "活用形を表示 - Show inflection▼";
		const btnTextHide = isVerb
			? "活用形を非表示 - Hide conjugation▲"
			: "活用形を非表示 - Hide inflection▲";
		
		if (initializing && !obj.btnElem) {
			const btnElem = document.createElement("a");
			btnElem.setAttribute("class", "conj-button");
			btnElem.setAttribute("role", "button");
			btnElem.setAttribute("tabindex", "0");
			btnElem.setAttribute("href", "javascript:;");
			btnElem.onclick = () => { processSearchResultConjugations(index); return false; }
			btnElem.textContent = btnTextShow;
			obj.btnElem = btnElem;
			obj.collapsed = true;
			entryElem.appendChild(btnElem);
		} else {
			const btnElem = obj.btnElem;
			const collapsed = obj.collapsed;
			
			if (collapsed) {
				btnElem.textContent = btnTextHide;
				obj.collapsed = false;
				
				const headers = isVerb
					? [ "～ます形", "～て形", "～た形", "～ない形", "～なかった形", "～ば形",
						"使役形", "受身形", "命令形", "可能形", "～う形" ]
					: [ "～いです形", "～くて形", "～かった形", "～くない形", "～くなかった形",
						"～ければ形", "～。形", "く形" ];
				
				const tableElem = document.createElement("table");
				tableElem.setAttribute("class", "conj-table");
				
				const sourceTr = document.createElement("tr");
				const sourceTd = document.createElement("td");
				sourceTd.setAttribute("class", "sources");
				sourceTr.setAttribute("style", "text-align:center;border-top:none;border-left:none;border-right:none;");
				sourceTd.setAttribute("style", "text-align:center;border-top:none;border-left:none;border-right:none;");
				sourceTd.setAttribute("colspan", "2");
				sourceTd.textContent = "(OJAD)";
				sourceTr.appendChild(sourceTd);
				tableElem.appendChild(sourceTr);
				
				for (let i = 0; i < headers.length; i++) {
					const header = headers[i];
					const conjugation = conjugations[i];
					
					const conjugationTr = document.createElement("tr");
					
					const headerTd = document.createElement("td");
					headerTd.textContent = headers[i];
					conjugationTr.appendChild(headerTd);
					
					const conjugationTd = document.createElement("td");
					const subtable = document.createElement("table");
					for (const pronunciation of conjugation) {
						const pronunciationElem =
							createAccentElem(pronunciation.accent, pronunciation.tokenizedKana);
						const pronunciationTr = document.createElement("tr");
						pronunciationTr.appendChild(pronunciationElem);
						subtable.appendChild(pronunciationTr);
					}
					conjugationTd.appendChild(subtable);
					conjugationTr.appendChild(conjugationTd);
					tableElem.appendChild(conjugationTr);
				}
				obj.tableElem = tableElem;
				entryElem.appendChild(tableElem);
				
			} else {
				if (obj.tableElem && entryElem.contains(obj.tableElem)) {
					entryElem.removeChild(obj.tableElem);
				}
				btnElem.textContent = btnTextShow;
				obj.collapsed = true;
			}
		}
		
	}
	
	function getFilterPronunciationSourcesFunc() {
		const params = new URLSearchParams(window.location.search);
		if (params.get("wadoku") === "true") {
			return (pronunciationSources) => {
				return pronunciationSources;
			}
		} else {
			return (pronunciationSources) => {
				return pronunciationSources.filter(x => x !== "Wadoku");
			}
		}
	}
	
}
