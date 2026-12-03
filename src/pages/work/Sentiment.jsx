import { useState } from 'react';
import ProjectPage from '../../components/ProjectPage/ProjectPage';
import './Sentiment.css';

/*
 * Two cells from base_nltk.ipynb: an editable `example`, and
 * sent_pipeline(example) running the same default model the notebook loaded
 * (distilbert-base-uncased-finetuned-sst-2-english) via transformers.js.
 */

const NOTEBOOK_EXAMPLE = 'its hard to beat tide pods for convenience ive never had any problems with them like some people have reported i throw a pod into the bottom of the washer put clothes in and push start on the machine clothes and my laundry room smell great clothes are clean and im happy very convenient';

const pyStr = s => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

// Loaded from a CDN at click time rather than installed from npm: the npm
// package drags in onnxruntime-node, whose install script fails on Linux CI
// (it tries to download CUDA binaries). Only the browser build is needed.
const TRANSFORMERS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';

let pipelinePromise = null;
function loadPipeline() {
    if (!pipelinePromise) {
        pipelinePromise = import(/* @vite-ignore */ TRANSFORMERS_URL).then(({ pipeline }) =>
            pipeline('sentiment-analysis', 'Xenova/distilbert-base-uncased-finetuned-sst-2-english')
        );
        pipelinePromise.catch(() => { pipelinePromise = null; });
    }
    return pipelinePromise;
}

function Cell({ n, code, children, out, outN = n }) {
    return (
        <div className="nb-cell">
            <div className="nb-in">
                <span className="nb-prompt">In [{n ?? ' '}]:</span>
                <div className="nb-code">{children ?? <pre>{code}</pre>}</div>
            </div>
            {out != null && (
                <div className="nb-out">
                    <span className="nb-prompt">{outN ? `Out[${outN}]:` : ''}</span>
                    <pre>{out}</pre>
                </div>
            )}
        </div>
    );
}

function Notebook() {
    const [example, setExample] = useState(NOTEBOOK_EXAMPLE);
    const [pipe, setPipe] = useState({ state: 'idle', text: null, out: null });

    const runPipeline = async () => {
        const text = example;
        setPipe({ state: 'loading', text, out: null });
        try {
            const classify = await loadPipeline();
            setPipe(p => ({ ...p, state: 'running' }));
            const [r] = await classify(text);
            setPipe({ state: 'done', text, out: `[{'label': ${pyStr(r.label)}, 'score': ${r.score}}]` });
        } catch (e) {
            setPipe({ state: 'error', text, out: `Error: ${e.message}` });
        }
    };

    const pipeStale = pipe.text !== null && pipe.text !== example;
    let pipeOut = null;
    if (pipe.state === 'loading') pipeOut = 'Downloading distilbert-base-uncased-finetuned-sst-2-english (~67 MB, once)…';
    else if (pipe.state === 'running') pipeOut = 'Running…';
    else if (pipe.out) pipeOut = pipe.out;

    return (
        <div className="nb">
            <Cell n={1}>
                <pre>example = <span className="nb-str">&quot;</span></pre>
                <textarea
                    className="nb-edit"
                    value={example}
                    onChange={e => setExample(e.target.value)}
                    rows={4}
                    spellCheck={false}
                    aria-label="example"
                />
                <pre><span className="nb-str">&quot;</span></pre>
            </Cell>

            <Cell n={2} out={pipeOut}>
                <pre>sent_pipeline(example)</pre>
                <button className="demo-button nb-run" onClick={runPipeline} disabled={pipe.state === 'loading' || pipe.state === 'running'}>
                    {pipe.state === 'idle' ? '▶ Run' : pipeStale ? '▶ Re-run' : '▶ Run'}
                </button>
            </Cell>
        </div>
    );
}

function Sentiment() {
    return (
        <ProjectPage
            title="Sentiment Analysis"
            repo="https://github.com/bemndy/pg-sentiment-analysis"
        >
            <Notebook />
        </ProjectPage>
    );
}

export default Sentiment;
