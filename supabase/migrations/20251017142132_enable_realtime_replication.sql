/*
  # Enable Real-time Replication

  1. Configuration
    - Enable real-time replication for work_orders table
    - Enable real-time replication for manifests table  
    - Enable real-time replication for cocs table
    - Enable real-time replication for all stage-related tables

  2. Purpose
    - Allow multiple users to see updates in real-time
    - Automatically refresh dashboard when any user makes changes
    - Provide live updates across all connected clients
*/

-- Enable real-time for core tables
ALTER PUBLICATION supabase_realtime ADD TABLE work_orders;
ALTER PUBLICATION supabase_realtime ADD TABLE manifests;
ALTER PUBLICATION supabase_realtime ADD TABLE cocs;

-- Enable real-time for stage tables
ALTER PUBLICATION supabase_realtime ADD TABLE intake_weights;
ALTER PUBLICATION supabase_realtime ADD TABLE bucking_totes;
ALTER PUBLICATION supabase_realtime ADD TABLE drying_out_totes;
ALTER PUBLICATION supabase_realtime ADD TABLE trimming_totes;
ALTER PUBLICATION supabase_realtime ADD TABLE trimming_out_totes;
ALTER PUBLICATION supabase_realtime ADD TABLE machine_trim_totes;
ALTER PUBLICATION supabase_realtime ADD TABLE machine_trim_out_totes;
ALTER PUBLICATION supabase_realtime ADD TABLE bagging_totes;
ALTER PUBLICATION supabase_realtime ADD TABLE bagging_in_totes;
ALTER PUBLICATION supabase_realtime ADD TABLE final_audit;