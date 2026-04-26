import fs from 'fs';
import path from 'path';

const logFile = path.join(process.cwd(), '.gemini', 'hooks', 'hook.log');
const stateFile = path.join(process.cwd(), '.gemini', 'hooks', 'hook_state.json');
const debug = (msg) => fs.appendFileSync(logFile, `[${new Date().toISOString()}] ${msg}\n`);

let inputData = '';
process.stdin.on('data', chunk => {
    inputData += chunk;
});

process.stdin.on('end', () => {
    try {
        if (!inputData) {
            console.log(JSON.stringify({ decision: "allow" }));
            return;
        }

        let data;
        try {
            data = JSON.parse(inputData);
        } catch (parseErr) {
            debug(`JSON Parse Error: ${parseErr.message}`);
            process.exit(1);
        }
        
        let responseText = data.prompt_response || '';
        if (!responseText) {
            console.log(JSON.stringify({ decision: "allow" }));
            return;
        }

        const projectDir = process.env.GEMINI_PROJECT_DIR || process.cwd();
        const targetPath = path.join(projectDir, '@voice-monitor', 'last_response.txt');

        // Limpieza de Markdown y códigos
        let cleanText = responseText
            .replace(/```[\s\S]*?```/g, ' [código] ')
            .replace(/[*_#`]/g, '')
            .trim();

        // Cargar estado anterior
        let lastFullText = '';
        let lastSessionId = '';
        if (fs.existsSync(stateFile)) {
            try {
                const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
                lastFullText = state.lastFullText || '';
                lastSessionId = state.sessionId || '';
            } catch (e) {}
        }

        // Si es la misma sesión y el texto no ha crecido, ignoramos
        if (data.session_id === lastSessionId && cleanText === lastFullText) {
            debug('No changes in text, skipping');
            console.log(JSON.stringify({ decision: "allow" }));
            return;
        }

        // Si el texto nuevo contiene al anterior, solo mandamos la diferencia
        let delta = cleanText;
        if (data.session_id === lastSessionId && cleanText.startsWith(lastFullText)) {
            delta = cleanText.substring(lastFullText.length).trim();
        }

        if (delta && delta.length > 2) {
            debug(`Writing delta: "${delta.substring(0, 30)}..."`);
            fs.writeFileSync(targetPath, delta, 'utf8');
            
            // Actualizar estado
            fs.writeFileSync(stateFile, JSON.stringify({
                lastFullText: cleanText,
                sessionId: data.session_id
            }), 'utf8');
        }
        
        console.log(JSON.stringify({ decision: "allow" }));
    } catch (err) {
        debug(`Error: ${err.message}`);
        process.exit(1);
    }
});
