package com.enterprise.logagent.indexer;

import com.enterprise.logagent.model.FileOffsetPointer;
import org.mapdb.BTreeMap;
import org.mapdb.DB;
import org.mapdb.Serializer;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.util.*;

@Component
public class MapDbIndexManager {

    private final DB db;
    private final List<String> supportedIndexes = Arrays.asList(
            "correlationId", "transactionId", "requestId", "employeeId", "policyNumber", "claimNumber"
    );

    @Autowired
    public MapDbIndexManager(DB db) {
        this.db = db;
    }

    @SuppressWarnings("unchecked")
    private BTreeMap<String, ArrayList<FileOffsetPointer>> getIndexMap(String indexName) {
        if (!supportedIndexes.contains(indexName)) {
            throw new IllegalArgumentException("Unsupported index name: " + indexName);
        }
        return db.treeMap(indexName)
                .keySerializer(Serializer.STRING)
                .valueSerializer(Serializer.JAVA)
                .createOrOpen();
    }

    public synchronized void addIndexesBatch(Map<String, Map<String, FileOffsetPointer>> batch) {
        for (Map.Entry<String, Map<String, FileOffsetPointer>> fieldEntry : batch.entrySet()) {
            String indexName = fieldEntry.getKey();
            BTreeMap<String, ArrayList<FileOffsetPointer>> map = getIndexMap(indexName);
            
            for (Map.Entry<String, FileOffsetPointer> keyEntry : fieldEntry.getValue().entrySet()) {
                String key = keyEntry.getKey();
                FileOffsetPointer pointer = keyEntry.getValue();
                
                ArrayList<FileOffsetPointer> list = map.get(key);
                if (list == null) {
                    list = new ArrayList<>();
                }
                list.add(pointer);
                map.put(key, list);
            }
        }
        db.commit();
    }

    public List<FileOffsetPointer> getOffsets(String indexName, String key) {
        BTreeMap<String, ArrayList<FileOffsetPointer>> map = getIndexMap(indexName);
        List<FileOffsetPointer> result = map.get(key);
        return result != null ? result : Collections.emptyList();
    }

    public synchronized void pruneFileReferences(Set<String> activeFileNames) {
        for (String indexName : supportedIndexes) {
            BTreeMap<String, ArrayList<FileOffsetPointer>> map = getIndexMap(indexName);
            Iterator<Map.Entry<String, ArrayList<FileOffsetPointer>>> iterator = map.entrySet().iterator();
            
            while (iterator.hasNext()) {
                Map.Entry<String, ArrayList<FileOffsetPointer>> entry = iterator.next();
                ArrayList<FileOffsetPointer> list = entry.getValue();
                
                boolean removed = list.removeIf(ptr -> !activeFileNames.contains(ptr.getFileName()));
                if (removed) {
                    if (list.isEmpty()) {
                        iterator.remove();
                    } else {
                        map.put(entry.getKey(), list);
                    }
                }
            }
        }
        db.commit();
    }

    public List<String> getSupportedIndexes() {
        return supportedIndexes;
    }
}
